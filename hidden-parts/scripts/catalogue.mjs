// Writes the catalogue from the code: catalogue.json (every part, as `entryOf` lists it) and the table in
// README.md between its catalogue markers. With --check it writes nothing and fails when either is not what
// the code would write, so the catalogue a reader or a model searches is always the code's.
//   npm run catalogue            write both
//   npm run catalogue -- --check exit 1 if either is stale (npm run check runs it first, after the types)
//   npm run part:done            write both, then npm run check: the one command after adding or changing a part
// Exit codes: 0 written or current, 1 stale (--check), 2 wrong usage or README.md has no markers.
import { readFileSync, writeFileSync } from 'node:fs';
import { entryOf, PARTS } from '../src/catalogue.ts';

const here = (p) => new URL(`../${p}`, import.meta.url);
const flag = process.argv[2];
const done = (code, word, why) => {
  if (why) console.error(`hidden-parts catalogue: ${why}`);
  console.log(`hidden-parts catalogue: exit ${code} ${word}`);
  process.exit(code);
};
if (flag !== undefined && flag !== '--check') done(2, 'USAGE', 'usage: npm run catalogue [-- --check]');

const entries = PARTS.map(entryOf);
const json = `${JSON.stringify({ schema: 'hidden-parts-catalogue/1', parts: entries }, null, 2)}\n`;
const cell = (s) => String(s).replaceAll('|', '\\|');
const rows = entries.map((e) => {
  const anchors = Object.keys(e.anchors).join(', ') || '–';
  const movers = e.movers.map((m) => `${m.name} (${[...new Set(m.does.map((d) => d.action))].join(', ')})`).join('; ') || (e.carried.length ? 'carried whole (travel)' : '–'); // prettier-ignore
  const holds = [...Object.keys(e.tops).map((t) => `top ${t}`), ...Object.keys(e.bays).map((b) => `bay ${b}`)].join(', ') || '–'; // prettier-ignore
  return `| \`${e.id}\` | ${cell(e.name)} | ${cell(e.labels.join(', '))} | ${e.size.join(' × ')} | ${e.stands} | ${anchors} | ${holds} | ${movers} | ${e.hot.join(', ') || '–'} |`; // prettier-ignore
});
const table = [
  '| id | Name | Labels (what it can stand for) | Size w × d × h (m) | Stands on | Anchors | Holds | Movers | May be hot |',
  '|---|---|---|---|---|---|---|---|---|',
  ...rows,
].join('\n');
const [START, END] = ['<!-- catalogue:start -->', '<!-- catalogue:end -->'];
const readme = readFileSync(here('README.md'), 'utf8');
const a = readme.indexOf(START);
const b = readme.indexOf(END);
if (a < 0 || b < a) done(2, 'USAGE', `README.md has no ${START} … ${END} markers`);
const nextReadme = `${readme.slice(0, a + START.length)}\n${table}\n${readme.slice(b)}`;
let jsonNow = '';
try {
  jsonNow = readFileSync(here('catalogue.json'), 'utf8');
} catch {
  jsonNow = ''; // not written yet: stale, said below
}
if (flag === '--check') {
  const stale = [jsonNow !== json && 'catalogue.json', readme !== nextReadme && 'README.md'].filter(Boolean);
  if (stale.length) {
    console.log(`hidden-parts catalogue: ${stale.join(' and ')} ${stale.length > 1 ? 'differ' : 'differs'} from the code. Fix: npm run part:done (writes them, then runs the check), or npm run catalogue, then npm run check`); // prettier-ignore
    done(1, 'STALE');
  }
  done(0, 'OK');
}
writeFileSync(here('catalogue.json'), json);
writeFileSync(here('README.md'), nextReadme);
console.log(`hidden-parts catalogue: wrote ${entries.length} parts to catalogue.json and README.md`);
done(0, 'OK');
