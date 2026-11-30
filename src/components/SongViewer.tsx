import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  ArrowLeft,
  Star,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Pencil,
  Check,
  Plus,
  Trash2,
  CloudOff,
  Loader2,
} from 'lucide-react';
import { Song, ViewMode } from '../types';
import { useAutoScroll } from '../hooks/useAutoScroll';
import { SaveStatus } from '../hooks/useCarols';

interface SongViewerProps {
  song: Song;
  onBack: () => void;
  onNextSong?: () => void;
  onPrevSong?: () => void;
  isFavorite: boolean;
  onToggleFavorite: (id: number) => void;
  fontSize: number;
  onChangeFontSize: (delta: number) => void;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  onUpdateSong: (updated: Song, immediate?: boolean) => void;
  saveStatus: SaveStatus;
  saveError: string | null;
}

const VIEW_MODES: ViewMode[] = ['tamil', 'english', 'both'];
const SCROLL_SPEEDS = [0.7, 1.0, 1.5];

export const SongViewer: React.FC<SongViewerProps> = ({
  song,
  onBack,
  onNextSong,
  onPrevSong,
  isFavorite,
  onToggleFavorite,
  fontSize,
  onChangeFontSize,
  viewMode,
  onChangeViewMode,
  onUpdateSong,
  saveStatus,
  saveError,
}) => {
  const { isScrolling, speed, setSpeed, toggleScrolling, stopScrolling } = useAutoScroll();
  const [spotlightEnabled, setSpotlightEnabled] = useState(true);
  const [activeSectionIdx, setActiveSectionIdx] = useState(0);
  const [pulsingIdx, setPulsingIdx] = useState<number | null>(null);
  const [starPulsing, setStarPulsing] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  // #2 Anchored speed popover state
  const [speedPopoverOpen, setSpeedPopoverOpen] = useState(false);
  const speedContainerRef = useRef<HTMLDivElement | null>(null);

  // #15 Track the finger (horizontal swipe state)
  const [swipeX, setSwipeX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const swipeAxisRef = useRef<'x' | 'y' | null>(null);

  const sectionRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Reset scroll, spotlight, swipe, and stop auto-scroll when switching songs
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    stopScrolling();
    setActiveSectionIdx(0);
    setPulsingIdx(0);
    setSwipeX(0);
    setSpeedPopoverOpen(false);
    setIsEditing(false);
  }, [song.id, stopScrolling]);

  const handleToggleEdit = () => {
    if (isEditing) {
      onUpdateSong(song, true);
      setIsEditing(false);
    } else {
      stopScrolling();
      setIsEditing(true);
    }
  };

  const updateTitle = (field: 'titleTamil' | 'titleEnglish', value: string) => {
    onUpdateSong({ ...song, [field]: value });
  };

  const updateLine = (
    sIdx: number,
    lIdx: number,
    field: 'tamil' | 'english' | 'repeat',
    value: string | number
  ) => {
    const nextSections = song.sections.map((sec, si) => {
      if (si !== sIdx) return sec;
      return {
        ...sec,
        lines: sec.lines.map((line, li) =>
          li === lIdx ? { ...line, [field]: value } : line
        ),
      };
    });
    onUpdateSong({ ...song, sections: nextSections });
  };

  const addLine = (sIdx: number) => {
    const nextSections = song.sections.map((sec, si) =>
      si === sIdx
        ? { ...sec, lines: [...sec.lines, { tamil: '', english: '', repeat: 1 }] }
        : sec
    );
    onUpdateSong({ ...song, sections: nextSections });
  };

  const removeLine = (sIdx: number, lIdx: number) => {
    const nextSections = song.sections.map((sec, si) => {
      if (si !== sIdx || sec.lines.length <= 1) return sec;
      return { ...sec, lines: sec.lines.filter((_, li) => li !== lIdx) };
    });
    onUpdateSong({ ...song, sections: nextSections });
  };

  // #10 Pulse once when active Spotlight verse changes
  useEffect(() => {
    if (!spotlightEnabled) return;
    setPulsingIdx(activeSectionIdx);
    const t = setTimeout(() => setPulsingIdx(null), 620);
    return () => clearTimeout(t);
  }, [activeSectionIdx, spotlightEnabled]);

  // Close anchored speed popover on outside tap
  useEffect(() => {
    if (!speedPopoverOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (speedContainerRef.current && !speedContainerRef.current.contains(e.target as Node)) {
        setSpeedPopoverOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    return () => window.removeEventListener('pointerdown', handleOutside);
  }, [speedPopoverOpen]);

  // Track which verse/chorus is centered in the reading viewport
  useEffect(() => {
    if (!spotlightEnabled) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = Number(entry.target.getAttribute('data-section-idx'));
            if (!Number.isNaN(idx)) {
              setActiveSectionIdx(idx);
            }
          }
        }
      },
      {
        rootMargin: '-35% 0px -45% 0px',
        threshold: 0.1,
      }
    );

    sectionRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [song.id, song.sections.length, spotlightEnabled]);

  const focusSection = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(song.sections.length - 1, idx));
      setActiveSectionIdx(clamped);
      sectionRefs.current[clamped]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    },
    [song.sections.length]
  );

  // #15 Finger-tracking swipe handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    swipeAxisRef.current = null;
    setIsSwiping(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartRef.current || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - touchStartRef.current.x;
    const dy = e.touches[0].clientY - touchStartRef.current.y;

    if (!swipeAxisRef.current) {
      if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
        swipeAxisRef.current = Math.abs(dx) > Math.abs(dy) * 1.25 ? 'x' : 'y';
      }
    }

    if (swipeAxisRef.current === 'x') {
      // Apply subtle resistance at first/last carol boundaries
      const atBoundary = (dx > 0 && !onPrevSong) || (dx < 0 && !onNextSong);
      const damped = atBoundary ? dx * 0.25 : dx * 0.85;
      setSwipeX(Math.max(-140, Math.min(140, damped)));
    }
  };

  const handleTouchEnd = () => {
    setIsSwiping(false);
    if (swipeAxisRef.current === 'x') {
      if (swipeX <= -65 && onNextSong) {
        setSwipeX(0);
        onNextSong();
      } else if (swipeX >= 65 && onPrevSong) {
        setSwipeX(0);
        onPrevSong();
      } else {
        // #17 Snap cleanly back to valid 0px rest position
        setSwipeX(0);
      }
    } else {
      setSwipeX(0);
    }
    touchStartRef.current = null;
    swipeAxisRef.current = null;
  };

  const handleStarClick = () => {
    setStarPulsing(true);
    setTimeout(() => setStarPulsing(false), 620);
    onToggleFavorite(song.id);
  };

  // Dynamic Proportional Leading Formula
  const dynamicLineHeight = useMemo(() => {
    const minSize = 14;
    const maxSize = 30;
    const clamped = Math.min(maxSize, Math.max(minSize, fontSize));
    const ratio = (clamped - minSize) / (maxSize - minSize);
    return Number((1.85 - ratio * 0.4).toFixed(2));
  }, [fontSize]);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'j') {
        e.preventDefault();
        onNextSong?.();
      } else if (e.key === 'ArrowLeft' || e.key === 'k') {
        e.preventDefault();
        onPrevSong?.();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        focusSection(activeSectionIdx + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        focusSection(activeSectionIdx - 1);
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        toggleScrolling();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (speedPopoverOpen) {
          setSpeedPopoverOpen(false);
        } else {
          onBack();
        }
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        onChangeFontSize(1);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        onChangeFontSize(-1);
      } else if (e.key.toLowerCase() === 't') {
        e.preventDefault();
        onChangeViewMode(
          viewMode === 'tamil' ? 'english' : viewMode === 'english' ? 'both' : 'tamil'
        );
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    onNextSong,
    onPrevSong,
    focusSection,
    activeSectionIdx,
    toggleScrolling,
    onBack,
    speedPopoverOpen,
    onChangeFontSize,
    onChangeViewMode,
    viewMode,
  ]);

  const activeModeIndex = VIEW_MODES.indexOf(viewMode);

  return (
    <div className="min-h-screen bg-[#07090F] candlelight-glow text-slate-100 flex flex-col pb-32 overflow-x-hidden">
      {/* Screen reader live region */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {`Carol ${song.id}: ${song.titleTamil}, ${song.titleEnglish}. ${
          isScrolling ? `Auto scrolling at ${speed}x` : 'Auto scroll paused'
        }. Text size ${fontSize} pixels.`}
      </div>

      {/* #5 Animate from headings + #6 Graceful 2-line wrap for long Tamil titles */}
      <header className="sticky top-0 z-30 glass-nav pt-safe backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 h-10 px-3 rounded-xl bg-[#0E131F] text-xs font-medium text-slate-200 hover:bg-slate-800 border border-slate-700/60 btn-press shrink-0"
            title="Back to song list (Esc)"
            aria-label="Back to song list"
          >
            <ArrowLeft className="w-4 h-4 text-[#E2B867]" />
            <span className="font-sans">Carols</span>
          </button>

          <div className="flex-1 text-center min-w-0 px-1 animate-heading-enter">
            <h2 className="text-sm sm:text-base font-semibold text-white tracking-wide line-clamp-2 leading-snug text-balance tabular-numbers">
              #{song.id}. {song.titleTamil}
            </h2>
            <p className="text-xs text-[#E2B867]/90 font-sans truncate font-medium mt-0.5">
              {song.titleEnglish}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleEdit}
              className={`h-10 px-2.5 sm:px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-semibold btn-press transition-colors duration-150 ${
                isEditing
                  ? 'bg-[#D4AF37] border-[#D4AF37] text-slate-950'
                  : 'bg-[#0E131F] border-slate-700/60 text-slate-200 hover:border-[#D4AF37]/50 hover:text-[#E2B867]'
              }`}
              title={isEditing ? 'Finish editing & save' : 'Edit lyrics'}
              aria-label={isEditing ? 'Done editing' : 'Edit carol lyrics'}
            >
              {isEditing ? <Check className="w-4 h-4" /> : <Pencil className="w-3.5 h-3.5" />}
              <span className="font-sans">{isEditing ? 'Done' : 'Edit'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSpotlightEnabled((prev) => !prev)}
              className={`w-10 h-10 rounded-xl border flex items-center justify-center btn-press transition-colors duration-150 ${
                spotlightEnabled
                  ? 'bg-[#D4AF37]/15 border-[#D4AF37]/50 text-[#E2B867]'
                  : 'bg-[#0E131F] border-slate-700/60 text-slate-400 hover:text-slate-200'
              }`}
              title={spotlightEnabled ? 'Active Verse Spotlight: On' : 'Active Verse Spotlight: Off'}
              aria-label="Toggle active verse spotlight"
              aria-pressed={spotlightEnabled}
            >
              <Sparkles className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleStarClick}
              className={`w-10 h-10 rounded-xl bg-[#0E131F] border border-slate-700/60 flex items-center justify-center text-slate-400 hover:text-[#E2B867] btn-press ${
                starPulsing ? 'animate-pulse-once' : ''
              }`}
              title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            >
              <Star
                className={`w-4 h-4 transition-transform duration-150 ${
                  isFavorite ? 'fill-[#E2B867] text-[#E2B867] scale-110' : ''
                }`}
              />
            </button>
          </div>
        </div>
      </header>

      {/* Main Lyrics Body (#5 delayed content entrance + #15 finger-tracking swipe) */}
      <main
        onTouchStart={isEditing ? undefined : handleTouchStart}
        onTouchMove={isEditing ? undefined : handleTouchMove}
        onTouchEnd={isEditing ? undefined : handleTouchEnd}
        style={{
          transform: !isEditing && swipeX !== 0 ? `translateX(${swipeX}px)` : undefined,
          transition: isSwiping ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="max-w-3xl mx-auto w-full px-4 sm:px-6 pt-5 flex-1 animate-content-enter"
      >
        {/* Auto-Save Status & Title Editor Banner when Editing */}
        {isEditing && (
          <div className="mb-4 p-4 sm:p-5 rounded-2xl spotlight-active space-y-3 font-sans">
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#E2B867]">
                Editing Public Songbook
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                {saveStatus === 'saving' && (
                  <>
                    <Loader2 className="w-3.5 h-3.5 text-[#E2B867] animate-spin" />
                    <span className="text-[#E2B867]">Auto-saving...</span>
                  </>
                )}
                {saveStatus === 'saved' && (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Saved for all users</span>
                  </>
                )}
                {saveStatus === 'offline' && (
                  <>
                    <CloudOff className="w-3.5 h-3.5 text-amber-300" />
                    <span className="text-amber-200">Offline — saved locally</span>
                  </>
                )}
                {saveStatus === 'error' && (
                  <span className="text-rose-300">Save failed: {saveError || 'Check DB permissions'}</span>
                )}
                {saveStatus === 'idle' && (
                  <span className="text-slate-300">Changes auto-save</span>
                )}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-300 mb-1">Tamil Title</label>
                <input
                  type="text"
                  value={song.titleTamil}
                  onChange={(e) => updateTitle('titleTamil', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950/90 border border-slate-700 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-300 mb-1">English Title</label>
                <input
                  type="text"
                  value={song.titleEnglish}
                  onChange={(e) => updateTitle('titleEnglish', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950/90 border border-slate-700 text-sm text-[#E2B867] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>
          </div>
        )}

        <div className="space-y-4">
          {song.sections.map((section, sIdx) => {
            const isChorus = section.type === 'chorus';
            const isFocused = isEditing || !spotlightEnabled || activeSectionIdx === sIdx;
            const shouldPulse = !isEditing && pulsingIdx === sIdx;

            return (
              <div
                key={sIdx}
                ref={(el) => {
                  sectionRefs.current[sIdx] = el;
                }}
                data-section-idx={sIdx}
                onClick={() => !isEditing && spotlightEnabled && focusSection(sIdx)}
                className={`p-4 sm:p-6 rounded-2xl transition-all duration-300 ${
                  !isEditing && spotlightEnabled ? 'cursor-pointer active:scale-[0.995]' : ''
                } ${shouldPulse ? 'animate-pulse-once' : ''} ${
                  isFocused
                    ? isChorus || spotlightEnabled
                      ? 'spotlight-active opacity-100'
                      : 'glass-panel opacity-100'
                    : 'glass-panel opacity-45 hover:opacity-85'
                }`}
              >
                {/* Section Header Label */}
                <div className="flex items-center justify-between mb-3.5 pb-2 border-b border-slate-800/80 font-sans">
                  <span
                    className={`text-xs font-semibold uppercase tracking-wider ${
                      isFocused || isChorus ? 'text-[#E2B867]' : 'text-slate-300'
                    }`}
                  >
                    {viewMode === 'english'
                      ? (section.label.match(/\(([^)]+)\)/)?.[1] || section.label)
                      : section.label}
                  </span>
                  {isChorus && (
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-[#D4AF37]/15 text-[#E2B867] border border-[#D4AF37]/30">
                      Chorus
                    </span>
                  )}
                </div>

                {/* Lyrics Lines (Read Mode vs Inline Auto-Save Edit Mode) */}
                {isEditing ? (
                  <div className="space-y-3 font-sans">
                    {section.lines.map((line, lIdx) => (
                      <div
                        key={lIdx}
                        className="p-3 rounded-xl bg-slate-950/75 border border-slate-800 space-y-2"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={line.tamil}
                            onChange={(e) => updateLine(sIdx, lIdx, 'tamil', e.target.value)}
                            placeholder="Tamil line..."
                            className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700/80 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                          />
                          <select
                            value={line.repeat || 1}
                            onChange={(e) => updateLine(sIdx, lIdx, 'repeat', Number(e.target.value))}
                            aria-label="Repeat count"
                            className="px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700/80 text-xs text-[#E2B867] font-semibold focus:outline-none focus:border-[#D4AF37]"
                          >
                            {[1, 2, 3, 4].map((n) => (
                              <option key={n} value={n}>
                                {n}x
                              </option>
                            ))}
                          </select>
                          {section.lines.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeLine(sIdx, lIdx)}
                              className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 hover:text-rose-400 btn-press"
                              aria-label="Remove line"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          value={line.english}
                          onChange={(e) => updateLine(sIdx, lIdx, 'english', e.target.value)}
                          placeholder="English transliteration..."
                          className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700/80 text-xs text-[#E2B867] focus:outline-none focus:border-[#D4AF37]"
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => addLine(sIdx)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-[#E2B867] border border-slate-700/70 btn-press"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Line</span>
                    </button>
                  </div>
                ) : (
                  <div
                    className="space-y-3.5 lyrics-pretty"
                    style={{
                      fontSize: `${fontSize}px`,
                      lineHeight: dynamicLineHeight,
                    }}
                  >
                    {section.lines.map((line, lIdx) => (
                      <div key={lIdx} className="space-y-1">
                        {(viewMode === 'tamil' || viewMode === 'both') && (
                          <p
                            className={`font-semibold tracking-wide ${
                              isFocused ? 'text-white' : 'text-slate-200'
                            }`}
                          >
                            {line.tamil}
                            {line.repeat && line.repeat > 1 && (
                              <span className="ml-2.5 text-xs font-sans px-2 py-0.5 rounded-md bg-slate-800 text-[#E2B867] border border-slate-700/60 font-semibold inline-block align-middle tabular-numbers">
                                {line.repeat}x
                              </span>
                            )}
                          </p>
                        )}

                        {(viewMode === 'english' || viewMode === 'both') && (
                          <p
                            className={`font-sans tracking-wide ${
                              viewMode === 'both'
                                ? 'text-[#E2B867] text-[0.88em] font-medium'
                                : isFocused
                                ? 'text-white font-semibold'
                                : 'text-slate-200'
                            }`}
                          >
                            {line.english}
                            {viewMode === 'english' && line.repeat && line.repeat > 1 && (
                              <span className="ml-2.5 text-xs font-sans px-2 py-0.5 rounded-md bg-slate-800 text-[#E2B867] border border-slate-700/60 font-semibold inline-block align-middle tabular-numbers">
                                {line.repeat}x
                              </span>
                            )}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </main>

      {/* #8 Reveal Floating Pill Dock from bottom edge */}
      <footer className="fixed bottom-3 sm:bottom-5 left-0 right-0 z-30 px-2.5 sm:px-6 pointer-events-none pb-[env(safe-area-inset-bottom,0px)] animate-dock-enter">
        <div className="max-w-xl mx-auto pointer-events-auto rounded-2xl bg-[#0E131F]/92 backdrop-blur-xl border border-[#D4AF37]/30 shadow-[0_12px_40px_rgba(0,0,0,0.85)] px-2 sm:px-3 py-2 flex items-center justify-between gap-1 sm:gap-2 font-sans">
          {/* Previous Carol (#9 visible label on sm+) */}
          <button
            type="button"
            onClick={onPrevSong}
            disabled={!onPrevSong}
            className="h-9 px-2 sm:px-2.5 flex items-center justify-center gap-0.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-800 disabled:opacity-25 disabled:pointer-events-none btn-press shrink-0 text-xs font-medium"
            title="Previous Carol (Left Arrow)"
            aria-label="Previous Carol"
          >
            <ChevronLeft className="w-4 h-4 text-[#E2B867]" />
            <span className="hidden sm:inline">Prev</span>
          </button>

          {/* #14 Sliding Tab Indicator Pill: TA | EN | Both */}
          <div className="relative grid grid-cols-3 bg-slate-950/90 rounded-xl p-0.5 border border-slate-800 shrink-0">
            <span
              aria-hidden="true"
              className="absolute top-0.5 bottom-0.5 left-0.5 w-[calc((100%-4px)/3)] rounded-lg bg-[#D4AF37] shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] pointer-events-none"
              style={{ transform: `translateX(${activeModeIndex * 100}%)` }}
            />
            {VIEW_MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeViewMode(mode)}
                className={`relative z-10 min-w-[36px] px-2 sm:px-2.5 h-9 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors duration-150 btn-press ${
                  viewMode === mode ? 'text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
                aria-pressed={viewMode === mode}
              >
                {mode === 'tamil' ? 'TA' : mode === 'english' ? 'EN' : 'Both'}
              </button>
            ))}
          </div>

          {/* Font Resize Pill: A- | A+ */}
          <div className="flex items-center bg-slate-950/90 rounded-xl p-0.5 border border-slate-800 shrink-0">
            <button
              type="button"
              onClick={() => onChangeFontSize(-1)}
              disabled={fontSize <= 14}
              className="w-8 sm:w-9 h-9 flex items-center justify-center rounded-lg text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none btn-press"
              title="Decrease text size (-)"
              aria-label="Decrease text size"
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => onChangeFontSize(1)}
              disabled={fontSize >= 30}
              className="w-8 sm:w-9 h-9 flex items-center justify-center rounded-lg text-xs font-semibold text-[#E2B867] hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none btn-press"
              title="Increase text size (+)"
              aria-label="Increase text size"
            >
              A+
            </button>
          </div>

          {/* Auto-Scroll Play/Pause + #2 Anchored Speed Popover */}
          <div
            ref={speedContainerRef}
            className="relative flex items-center bg-slate-950/90 rounded-xl p-0.5 border border-slate-800 shrink-0"
          >
            {/* Anchored Speed Popover */}
            <div
              role="menu"
              aria-label="Auto-scroll speed options"
              className={`absolute bottom-full right-0 mb-2 p-1 rounded-xl bg-[#0E131F]/95 backdrop-blur-xl border border-[#D4AF37]/40 shadow-[0_10px_30px_rgba(0,0,0,0.85)] flex items-center gap-1 origin-bottom transition-all ${
                speedPopoverOpen
                  ? 'opacity-100 scale-100 translate-y-0 duration-200 pointer-events-auto'
                  : 'opacity-0 scale-95 translate-y-1 duration-120 pointer-events-none'
              }`}
            >
              {SCROLL_SPEEDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="menuitemradio"
                  aria-checked={speed === s}
                  onClick={() => {
                    setSpeed(s);
                    setSpeedPopoverOpen(false);
                  }}
                  className={`min-w-[42px] h-9 px-2 rounded-lg text-xs font-semibold tabular-numbers btn-press transition-colors duration-150 ${
                    speed === s
                      ? 'bg-[#D4AF37] text-slate-950'
                      : 'text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={toggleScrolling}
              className={`flex items-center justify-center gap-1 min-w-[36px] h-9 px-2 sm:px-2.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-all duration-150 btn-press ${
                isScrolling
                  ? 'bg-[#D4AF37] text-slate-950'
                  : 'text-[#E2B867] hover:bg-slate-800'
              }`}
              title="Toggle Auto-Scroll (Spacebar)"
              aria-pressed={isScrolling}
            >
              {isScrolling ? (
                <Pause className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
              <span className="hidden xs:inline">{isScrolling ? 'Pause' : 'Auto'}</span>
            </button>

            {/* #13 Reserved digit space (min-w-[36px]) */}
            <button
              type="button"
              onClick={() => setSpeedPopoverOpen((prev) => !prev)}
              className="min-w-[36px] px-1.5 h-9 rounded-lg text-[11px] font-semibold text-slate-300 hover:text-[#E2B867] tabular-numbers text-center btn-press"
              title="Choose auto-scroll speed"
              aria-label={`Auto-scroll speed ${speed}x, tap to change`}
              aria-expanded={speedPopoverOpen}
            >
              {speed}x
            </button>
          </div>

          {/* Next Carol */}
          <button
            type="button"
            onClick={onNextSong}
            disabled={!onNextSong}
            className="h-9 px-2 sm:px-2.5 flex items-center justify-center gap-0.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-800 disabled:opacity-25 disabled:pointer-events-none btn-press shrink-0 text-xs font-medium"
            title="Next Carol (Right Arrow)"
            aria-label="Next Carol"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="w-4 h-4 text-[#E2B867]" />
          </button>
        </div>
      </footer>
    </div>
  );
};
