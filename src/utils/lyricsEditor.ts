import { SongSection } from '../types';

/**
 * Converts structured SongSection[] into a clean whole-song plain-text block
 * suitable for editing in a single textarea.
 */
export function sectionsToWholeText(
  sections: SongSection[],
  lang: 'tamil' | 'english'
): string {
  return sections
    .map((sec) => {
      const header = `[${sec.label}]`;
      const lines = sec.lines.map((l) => {
        const base = (lang === 'tamil' ? l.tamil : l.english).trim();
        return l.repeat && l.repeat > 1 ? `${base} (${l.repeat}x)` : base;
      });
      return [header, ...lines].join('\n');
    })
    .join('\n\n');
}

interface ParsedBlock {
  label?: string;
  lines: { text: string; repeat: number }[];
}

function parseBlocks(raw: string): ParsedBlock[] {
  const chunks = raw
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map((c) => c.trim())
    .filter(Boolean);

  return chunks.map((chunk) => {
    const rawLines = chunk.split('\n').map((l) => l.trim()).filter(Boolean);
    let label: string | undefined;
    let startIdx = 0;

    if (rawLines[0] && /^\[.+\]$/.test(rawLines[0])) {
      label = rawLines[0].slice(1, -1).trim();
      startIdx = 1;
    }

    const lines = rawLines.slice(startIdx).map((line) => {
      const match = line.match(/\s*\((\d+)x\)\s*$/i);
      if (match) {
        return {
          text: line.slice(0, match.index).trim(),
          repeat: Math.max(1, Math.min(9, Number(match[1]))),
        };
      }
      return { text: line, repeat: 1 };
    });

    return { label, lines };
  });
}

/**
 * Parses whole-song Tamil and English textareas back into structured SongSection[]
 * while preserving Chorus/Verse labels and repeat counts.
 */
export function wholeTextToSections(
  tamilText: string,
  englishText: string,
  fallbackSections: SongSection[]
): SongSection[] {
  const tamilBlocks = parseBlocks(tamilText);
  const englishBlocks = parseBlocks(englishText);
  const blockCount = Math.max(tamilBlocks.length, englishBlocks.length);

  if (blockCount === 0) {
    return [
      {
        type: 'verse',
        label: 'சரணம் 1 (Verse 1)',
        lines: [{ tamil: '', english: '', repeat: 1 }],
      },
    ];
  }

  const sections: SongSection[] = [];

  for (let i = 0; i < blockCount; i++) {
    const tb = tamilBlocks[i];
    const eb = englishBlocks[i];
    const fallback = fallbackSections[i];

    const label =
      tb?.label ||
      eb?.label ||
      fallback?.label ||
      (i === 0 ? 'பல்லவி (Chorus)' : `சரணம் ${i} (Verse ${i})`);

    const isChorus =
      /chorus|பல்லவி|முடிவு|outro/i.test(label) ||
      (!tb?.label && !eb?.label && fallback?.type === 'chorus');

    const lineCount = Math.max(tb?.lines.length || 0, eb?.lines.length || 0);
    const lines = [];

    for (let j = 0; j < lineCount; j++) {
      const tLine = tb?.lines[j];
      const eLine = eb?.lines[j];
      lines.push({
        tamil: tLine?.text ?? '',
        english: eLine?.text ?? '',
        repeat: tLine?.repeat && tLine.repeat > 1 ? tLine.repeat : eLine?.repeat || 1,
      });
    }

    sections.push({
      type: isChorus ? 'chorus' : 'verse',
      label,
      lines: lines.length > 0 ? lines : [{ tamil: '', english: '', repeat: 1 }],
    });
  }

  return sections;
}
