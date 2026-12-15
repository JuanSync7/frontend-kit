// Writes the catalogue from the code: catalogue.json (every part, as `entryOf` lists it) and the table in
// README.md between its catalogue markers. With --check it writes nothing and fails when either is stale.
//   npm run catalogue            write both
//   npm run catalogue -- --check exit 1 if either is stale (npm run check runs it)
// Exit codes: 0 written or current, 1 stale (--check), 2 wrong usage or README.md has no markers.
import { readFileSync, writeFileSync } from 'node:fs';
import { entryOf, PARTS } from '../src/catalogue.ts';

const here = (p) => new URL(`../${p}`, import.meta.url);
const flag = process.argv[2];
const done = (code, word, why) => {
  if (why) console.error(`pen-ink catalogue: ${why}`);
  console.log(`pen-ink catalogue: exit ${code} ${word}`);
  process.exit(code);
};
if (flag !== undefined && flag !== '--check') done(2, 'USAGE', 'usage: npm run catalogue [-- --check]');
const entries = PARTS.map(entryOf);
const json = `${JSON.stringify({ schema: 'pen-ink-catalogue/1', parts: entries }, null, 2)}\n`;
const cell = (s) => String(s).replaceAll('|', '\\|');
const table = [
  '| id | Name | Labels | Category | Placed | Params |',
  '|---|---|---|---|---|---|',
  ...entries.map((e) => `| \`${e.id}\` | ${cell(e.name)} | ${cell(e.labels.join(', '))} | ${e.category} | ${e.stands === 'free' ? 'where `at` says' : 'floor or a top'} | ${Object.keys(e.params).map((k) => `\`${k}\``).join(', ')} |`),
].join('\n');
const readme = readFileSync(here('README.md'), 'utf8');
const A = '<!-- catalogue:start -->', B = '<!-- catalogue:end -->';
if (!readme.includes(A) || !readme.includes(B)) done(2, 'NO-MARKERS', 'README.md has no catalogue markers');
const nextReadme = readme.slice(0, readme.indexOf(A) + A.length) + '\n' + table + '\n' + readme.slice(readme.indexOf(B));
let current = '';
try { current = readFileSync(here('catalogue.json'), 'utf8'); } catch {}
if (flag === '--check') {
  const stale = [current !== json && 'catalogue.json', nextReadme !== readme && 'README.md'].filter(Boolean);
  if (stale.length) done(1, 'STALE', `${stale.join(' and ')} not what the code writes: run npm run catalogue`);
  done(0, 'CURRENT');
}
writeFileSync(here('catalogue.json'), json);
writeFileSync(here('README.md'), nextReadme);
done(0, 'WRITTEN');
