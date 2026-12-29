import fs from 'node:fs';
import path from 'node:path';
import type { Font } from 'satori';

interface SubsetFace {
  filePath: string;
  ranges: Array<[number, number]>;
}

const subsetCache = new Map<string, SubsetFace[]>();
const bufferCache = new Map<string, Buffer>();

function readCached(filePath: string): Buffer {
  let buf = bufferCache.get(filePath);
  if (!buf) {
    buf = fs.readFileSync(filePath);
    bufferCache.set(filePath, buf);
  }
  return buf;
}

function parseUnicodeRanges(rangeStr: string): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  for (const token of rangeStr.split(',')) {
    const clean = token.trim().replace(/^U\+/i, '');
    if (!clean) continue;
    if (clean.includes('-')) {
      const [a, b] = clean.split('-');
      const start = parseInt(a, 16);
      const end = parseInt(b, 16);
      if (!Number.isNaN(start) && !Number.isNaN(end)) ranges.push([start, end]);
    } else {
      const cp = parseInt(clean, 16);
      if (!Number.isNaN(cp)) ranges.push([cp, cp]);
    }
  }
  return ranges;
}

function loadFontsourceSubsets(pkgDir: string, cssFile: string): SubsetFace[] {
  const key = `${pkgDir}:${cssFile}`;
  const cached = subsetCache.get(key);
  if (cached) return cached;

  const fullCss = path.resolve(process.cwd(), 'node_modules', pkgDir, cssFile);
  if (!fs.existsSync(fullCss)) return [];

  const css = fs.readFileSync(fullCss, 'utf8');
  const faces: SubsetFace[] = [];
  const blockRe = /@font-face\s*\{([\s\S]*?)\}/g;
  let m: RegExpExecArray | null;
  while ((m = blockRe.exec(css)) !== null) {
    const block = m[1];
    const woffMatch = block.match(/url\(\.\/(files\/[^)]+\.woff)\)\s*format\(['"]woff['"]\)/);
    const rangeMatch = block.match(/unicode-range\s*:\s*([^;]+);/);
    if (!woffMatch || !rangeMatch) continue;
    const filePath = path.resolve(process.cwd(), 'node_modules', pkgDir, woffMatch[1]);
    if (!fs.existsSync(filePath)) continue;
    faces.push({
      filePath,
      ranges: parseUnicodeRanges(rangeMatch[1]),
    });
  }

  subsetCache.set(key, faces);
  return faces;
}

function pickSubsetsForText(
  faces: SubsetFace[],
  text: string,
  prefix: string,
  weight: 400 | 700,
): { fonts: Font[]; familyNames: string[] } {
  const codePoints = new Set<number>();
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined) codePoints.add(cp);
  }

  const fonts: Font[] = [];
  const familyNames: string[] = [];
  let idx = 0;

  for (const face of faces) {
    let needed = false;
    for (const cp of codePoints) {
      for (const [start, end] of face.ranges) {
        if (cp >= start && cp <= end) {
          needed = true;
          break;
        }
      }
      if (needed) break;
    }
    if (needed) {
      const uniqueName = `${prefix}_${idx++}`;
      familyNames.push(uniqueName);
      fonts.push({
        name: uniqueName,
        data: readCached(face.filePath),
        weight,
        style: 'normal',
      });
    }
  }
  return { fonts, familyNames };
}

export function loadOgFontsForText(text: string): {
  fonts: Font[];
  cnBoldFamily: string;
  cnRegularFamily: string;
} {
  const root = path.resolve(process.cwd(), 'node_modules');
  const fonts: Font[] = [];

  const baseFiles: Array<{ file: string; name: string; weight: 400 | 700; style: 'normal' | 'italic' }> = [
    {
      file: path.join(root, '@fontsource/italiana/files/italiana-latin-400-normal.woff'),
      name: 'Italiana',
      weight: 400,
      style: 'normal',
    },
    {
      file: path.join(root, '@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff'),
      name: 'Instrument Serif',
      weight: 400,
      style: 'italic',
    },
    {
      file: path.join(root, '@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff'),
      name: 'Instrument Serif',
      weight: 400,
      style: 'normal',
    },
  ];

  for (const item of baseFiles) {
    if (fs.existsSync(item.file)) {
      fonts.push({
        name: item.name,
        data: readCached(item.file),
        weight: item.weight,
        style: item.style,
      });
    }
  }

  // Satori resolves glyph fallback across comma-separated unique font names
  const noto400 = loadFontsourceSubsets('@fontsource/noto-serif-sc', '400.css');
  const noto700 = loadFontsourceSubsets('@fontsource/noto-serif-sc', '700.css');
  const picked700 = pickSubsetsForText(noto700, text, 'NotoSCB', 700);
  const picked400 = pickSubsetsForText(noto400, text, 'NotoSCR', 400);

  fonts.push(...picked700.fonts, ...picked400.fonts);

  const cnBoldFamily = [...picked700.familyNames, ...picked400.familyNames, 'Instrument Serif'].join(', ');
  const cnRegularFamily = [...picked400.familyNames, ...picked700.familyNames, 'Instrument Serif'].join(', ');

  return { fonts, cnBoldFamily, cnRegularFamily };
}
