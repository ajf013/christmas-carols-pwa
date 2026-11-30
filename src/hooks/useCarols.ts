import { useState, useEffect, useCallback, useRef } from 'react';
import rawSongs from '../data/songs.json';
import { Song } from '../types';
import { supabase } from '../lib/supabase';

const CACHE_KEY = 'carols_cache_v1';
const PENDING_QUEUE_KEY = 'carols_pending_saves_v1';
const bundledSongs: Song[] = rawSongs as Song[];
const taCollator = new Intl.Collator('ta');

interface CarolRow {
  id: number;
  title_tamil: string;
  title_english: string;
  category: string;
  preview: string;
  sections: Song['sections'];
  updated_at?: string;
}

function rowToSong(row: CarolRow): Song {
  return {
    id: row.id,
    titleTamil: row.title_tamil,
    titleEnglish: row.title_english,
    category: row.category,
    preview: row.preview,
    sections: row.sections,
  };
}

function sortTamil(list: Song[]): Song[] {
  return [...list].sort((a, b) => taCollator.compare(a.titleTamil.trim(), b.titleTamil.trim()));
}

function loadInitialSongs(): Song[] {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as Song[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return sortTamil(parsed);
      }
    }
  } catch {
    // Fallback to bundled JSON
  }
  return sortTamil(bundledSongs);
}

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'offline' | 'error';

export function useCarols() {
  const [songs, setSongs] = useState<Song[]>(loadInitialSongs);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const persistLocalCache = useCallback((nextSongs: Song[]) => {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(nextSongs));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  // Fetch latest carols from Supabase when online
  const fetchFromSupabase = useCallback(async () => {
    if (!supabase || !navigator.onLine) return;

    const { data, error } = await supabase
      .from('carols')
      .select('id, title_tamil, title_english, category, preview, sections, updated_at')
      .order('id', { ascending: true });

    if (!error && data && data.length > 0) {
      const mapped = sortTamil((data as CarolRow[]).map(rowToSong));
      setSongs(mapped);
      persistLocalCache(mapped);
    }
  }, [persistLocalCache]);

  // Flush any offline queued saves when back online
  const flushPendingQueue = useCallback(async () => {
    if (!supabase || !navigator.onLine) return;
    try {
      const raw = localStorage.getItem(PENDING_QUEUE_KEY);
      if (!raw) return;
      const pending = JSON.parse(raw) as Record<string, Song>;
      const entries = Object.values(pending);
      if (entries.length === 0) return;

      for (const song of entries) {
        const firstLine = song.sections[0]?.lines[0]?.tamil || song.titleTamil;
        await supabase.from('carols').upsert({
          id: song.id,
          title_tamil: song.titleTamil,
          title_english: song.titleEnglish,
          category: song.category,
          preview: firstLine,
          sections: song.sections,
          updated_at: new Date().toISOString(),
        });
      }
      localStorage.removeItem(PENDING_QUEUE_KEY);
      setSaveStatus('saved');
      await fetchFromSupabase();
    } catch {
      // Retry on next online event
    }
  }, [fetchFromSupabase]);

  // Initial sync + Realtime subscription + Online listener
  useEffect(() => {
    fetchFromSupabase();
    flushPendingQueue();

    window.addEventListener('online', flushPendingQueue);

    const channel = supabase
      ? supabase
          .channel('public-carols-sync')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'carols' },
            (payload) => {
              if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
                const updated = rowToSong(payload.new as CarolRow);
                setSongs((prev) => {
                  const exists = prev.some((s) => s.id === updated.id);
                  const next = exists
                    ? prev.map((s) => (s.id === updated.id ? updated : s))
                    : [...prev, updated];
                  const sorted = sortTamil(next);
                  persistLocalCache(sorted);
                  return sorted;
                });
              }
            }
          )
          .subscribe()
      : null;

    return () => {
      window.removeEventListener('online', flushPendingQueue);
      if (channel && supabase) {
        supabase.removeChannel(channel);
      }
    };
  }, [fetchFromSupabase, flushPendingQueue, persistLocalCache]);

  // Persist a song to Supabase immediately
  const saveSongToDb = useCallback(
    async (song: Song) => {
      setSaveError(null);
      if (!supabase || !navigator.onLine) {
        try {
          const raw = localStorage.getItem(PENDING_QUEUE_KEY);
          const pending = raw ? (JSON.parse(raw) as Record<string, Song>) : {};
          pending[String(song.id)] = song;
          localStorage.setItem(PENDING_QUEUE_KEY, JSON.stringify(pending));
        } catch {
          // Ignore storage error
        }
        setSaveStatus('offline');
        return;
      }

      setSaveStatus('saving');
      const firstLine = song.sections[0]?.lines[0]?.tamil || song.titleTamil;

      const { error } = await supabase.from('carols').upsert({
        id: song.id,
        title_tamil: song.titleTamil,
        title_english: song.titleEnglish,
        category: song.category,
        preview: firstLine,
        sections: song.sections,
        updated_at: new Date().toISOString(),
      });

      if (error) {
        setSaveStatus('error');
        setSaveError(error.message);
      } else {
        setSaveStatus('saved');
      }
    },
    []
  );

  // Optimistic local update + 800ms debounced auto-save to Supabase
  const updateSongAutoSave = useCallback(
    (updatedSong: Song, immediate = false) => {
      const firstLine = updatedSong.sections[0]?.lines[0]?.tamil || updatedSong.titleTamil;
      const normalized: Song = { ...updatedSong, preview: firstLine };

      setSongs((prev) => {
        const next = sortTamil(prev.map((s) => (s.id === normalized.id ? normalized : s)));
        persistLocalCache(next);
        return next;
      });

      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }

      if (immediate) {
        saveSongToDb(normalized);
      } else {
        setSaveStatus('saving');
        saveTimerRef.current = window.setTimeout(() => {
          saveSongToDb(normalized);
        }, 800);
      }
    },
    [persistLocalCache, saveSongToDb]
  );

  return {
    songs,
    saveStatus,
    saveError,
    updateSongAutoSave,
    resetSaveStatus: useCallback(() => setSaveStatus('idle'), []),
  };
}
