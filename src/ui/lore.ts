/**
 * The lore docs (docs/lore/) as data for the codex. The files are bundled as text at build time and
 * read here, so the lore session's edits reach the game with no code change: flavour lines come from
 * NAMES.md's tables, the World section from WORLD.md, the Peoples from each people's file.
 *
 * Everything here tolerates a reshaped file: a table or heading that can't be found just yields
 * nothing, and the codex falls back to the rules text in defs.ts.
 */
import type { Faction } from '../core/defs';
import NAMES from '../../docs/lore/NAMES.md?raw';
import WORLD from '../../docs/lore/WORLD.md?raw';
import LIONGUARD from '../../docs/lore/LIONGUARD.md?raw';
import TUSKBORN from '../../docs/lore/TUSKBORN.md?raw';
import THORNWILD from '../../docs/lore/THORNWILD.md?raw';
import WELLWROUGHT from '../../docs/lore/WELLWROUGHT.md?raw';
import RIMEBOUND from '../../docs/lore/RIMEBOUND.md?raw';
import FREE_COMPANIES from '../../docs/lore/FREE-COMPANIES.md?raw';

/** Whose row a flavour line is: a people's, or everyone's (the wilds, the Vale's sites). */
export type LoreOwner = Faction | 'any';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Inline markdown to HTML: bold, italics, code and links (links keep only their text). */
export function inline(s: string) {
  return esc(s)
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '<em>$1</em>')
    .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<i>$2</i>')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/✱\s*/g, '');
}

/** Plain text: inline markdown stripped. */
export function plain(s: string) {
  return s
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/✱\s*/g, '')
    .trim();
}

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.trim());

const OWNER: [RegExp, LoreOwner][] = [
  [/empire of ages|lionguard/i, 'crown'],
  [/gnash|tuskborn/i, 'horn'],
  [/night elms|thornwild/i, 'wild'],
  [/supreme council|wellwrought/i, 'well'],
  [/rimeswarm|rimebound/i, 'rime'],
  [/company of zeroes|free compan/i, 'coin'],
];

/** Flavour by table and owner: `flavour.unit.crown.cavalry`, `flavour.unit.crown['cavalry+paladin']`. */
interface NamesData {
  unit: Record<LoreOwner, Record<string, string>>;
  building: Record<LoreOwner, Record<string, string>>;
  research: Record<string, string>;
  /** The Vale's named places (NAMES.md §8). */
  places: { place: string; name: string; flavour: string }[];
}

const empty = (): Record<LoreOwner, Record<string, string>> => ({ crown: {}, horn: {}, wild: {}, well: {}, rime: {}, coin: {}, any: {} });

function parseNames(md: string): NamesData {
  const out: NamesData = { unit: empty(), building: empty(), research: {}, places: [] };
  let part: 'unit' | 'building' | 'research' | 'places' | null = null;
  let owner: LoreOwner = 'any';
  for (const line of md.split('\n')) {
    const h2 = /^##\s+(.*)/.exec(line);
    if (h2 && !line.startsWith('###')) {
      const t = h2[1].toLowerCase();
      part = /units/.test(t) ? 'unit' : /buildings/.test(t) ? 'building' : /research/.test(t) ? 'research' : /vale/.test(t) ? 'places' : null;
      owner = 'any';
      continue;
    }
    const h3 = /^###\s+(.*)/.exec(line);
    if (h3) {
      owner = OWNER.find(([re]) => re.test(h3[1]))?.[1] ?? 'any';
      continue;
    }
    if (!part || !line.startsWith('|') || /^\|\s*-/.test(line)) continue;
    const c = cells(line);
    if (part === 'places') {
      if (c.length >= 3 && !/^place/i.test(c[0])) out.places.push({ place: plain(c[0]), name: plain(c[1]), flavour: plain(c[c.length - 1]) });
      continue;
    }
    // `key`, or `key` + variant (ranger, paladin)
    const m = /^`(\w+)`(?:\s*\+\s*(\w+))?/.exec(c[0]);
    if (!m) continue;
    const key = m[2] ? `${m[1]}+${m[2]}` : m[1];
    const flavour = plain(c[c.length - 1]);
    if (part === 'research') out.research[key] = flavour;
    else out[part][owner][key] = flavour;
  }
  return out;
}

let names: NamesData | null = null;
const N = () => (names ??= parseNames(NAMES));

/** The flavour line for a unit or building: the people's own row, else everyone's. */
export function flavour(kind: 'unit' | 'building', f: LoreOwner, key: string): string | undefined {
  const t = N()[kind];
  return t[f][key] ?? t.any[key];
}

/** The effect line for a research (the same for every people). */
export const researchFlavour = (key: string): string | undefined => N().research[key];

/** The Vale's named places. */
export const places = () => N().places;

// ---------------------------------------------------------------------------
// Prose sections

export interface LoreSection {
  title: string;
  html: string;
}

/** Markdown blocks to HTML: paragraphs, lists, quotes and tables. Planning notes are dropped. */
export function blocks(md: string): string {
  const out: string[] = [];
  const lines = md
    .replace(/\s*\*\(planned[^)]*\)\*/gi, '')
    .replace(/\s*\(planned[^)]*\)/gi, '')
    .split('\n');
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    const sub = /^###+\s+(.*)/.exec(l);
    if (sub) out.push(`<h5>${inline(sub[1])}</h5>`);
    if (!l.trim() || /^---+$/.test(l.trim()) || /^#/.test(l)) {
      i++;
      continue;
    }
    if (/^\s*[-*]\s/.test(l)) {
      const items: string[] = [];
      while (i < lines.length && lines[i].trim() && !/^#/.test(lines[i])) {
        if (/^\s*[-*]\s/.test(lines[i])) items.push(lines[i].replace(/^\s*[-*]\s+/, ''));
        else items[items.length - 1] += ` ${lines[i].trim()}`;
        i++;
      }
      out.push(`<ul>${items.map((t) => `<li>${inline(t)}</li>`).join('')}</ul>`);
      continue;
    }
    if (l.startsWith('|')) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].startsWith('|')) {
        if (!/^\|\s*-/.test(lines[i])) rows.push(cells(lines[i]));
        i++;
      }
      const [head, ...body] = rows;
      out.push(
        `<table class="cx-table"><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr>${body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</table>`,
      );
      continue;
    }
    const para: string[] = [];
    const quote = l.startsWith('>');
    while (i < lines.length && lines[i].trim() && !/^#/.test(lines[i]) && !/^\s*[-*]\s/.test(lines[i]) && !lines[i].startsWith('|')) {
      para.push(lines[i].replace(/^>\s?/, '').trim());
      i++;
    }
    out.push(quote ? `<blockquote>${inline(para.join(' '))}</blockquote>` : `<p>${inline(para.join(' '))}</p>`);
  }
  return out.join('');
}

/** A markdown file cut at headings of `level` (2 or 3), with each heading's body as HTML. */
function sections(md: string, level: 2 | 3): { title: string; body: string; parent: string }[] {
  const out: { title: string; body: string; parent: string }[] = [];
  let parent = '';
  let cur: { title: string; body: string[]; parent: string } | null = null;
  const flush = () => cur && out.push({ title: cur.title, body: cur.body.join('\n'), parent: cur.parent });
  for (const line of md.split('\n')) {
    const h = /^(#{1,6})\s+(.*)/.exec(line);
    if (h && h[1].length <= level) {
      flush();
      cur = null;
      if (h[1].length === level) cur = { title: plain(h[2]), body: [], parent };
      else parent = plain(h[2]);
      continue;
    }
    if (cur) cur.body.push(line);
  }
  flush();
  return out;
}

/**
 * The world bible as codex pages: its one-paragraph summary, then every topic (WORLD.md's
 * third-level headings), skipping the writers' guide at its end.
 */
export function worldSections(): LoreSection[] {
  const out: LoreSection[] = [];
  for (const s of sections(WORLD, 2)) {
    if (/writing/i.test(s.title)) continue;
    const subs = sections(`## x\n${s.body}`, 3);
    if (!subs.length) {
      const html = blocks(s.body);
      if (html) out.push({ title: s.title.replace(/^\d+\.\s*/, ''), html });
      continue;
    }
    // the text before the first sub-heading belongs with the chapter itself
    const lead = blocks(s.body.split(/^###\s/m)[0]);
    if (lead) out.push({ title: s.title.replace(/^\d+\.\s*/, ''), html: lead });
    for (const sub of subs) out.push({ title: sub.title, html: blocks(sub.body) });
  }
  return out;
}

// the files keep the peoples' first names (LIONGUARD.md is the Empire of Ages')
const PEOPLE: Record<Faction, string> = { crown: LIONGUARD, horn: TUSKBORN, wild: THORNWILD, well: WELLWROUGHT, rime: RIMEBOUND, coin: FREE_COMPANIES };

/** A people's file as one page: its motto, then who they are, what they believe and want, and their notables. */
export function peopleLore(f: Faction): { motto: string; html: string } {
  const md = PEOPLE[f] ?? '';
  const motto = /^>\s*(.*(?:\n>.*)*)/m.exec(md)?.[1].replace(/\n>\s*/g, ' ') ?? '';
  const keep = /who they are|believe|want from|wage war|heroes|secret/i;
  const html = sections(md, 2)
    .filter((s) => keep.test(s.title))
    .map((s) => `<h4>${esc(s.title)}</h4>${blocks(s.body.split(/^###\s+The roster/m)[0])}`)
    .join('');
  return { motto: inline(motto), html };
}
