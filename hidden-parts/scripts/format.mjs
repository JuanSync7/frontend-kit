// Formats the package's source as the site formats its copy, and holds each file to the site's length rule,
// so a part that passes here passes the site's `prettier --check src/figures` and `npm run lint` once synced.
// The site's Prettier is 3.8.3 with printWidth 120 and single quotes (this folder's .prettierrc, the same);
// its ESLint `max-lines` is 200 lines a file, blank lines and comment lines not counted. Unused locals and
// parameters (the site's `no-unused-vars`) are the type check's: tsconfig.json sets both.
//   npm run format             format src/ and scripts/fixtures/, then check the lengths (part:done runs it first)
//   npm run format -- --check  write nothing: exit 1 if a file is not formatted or is too long (check runs it)
// Exit codes: 0 formatted and within length, 1 a file unformatted (--check) or over length, 2 wrong usage.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as prettier from 'prettier';

/** The site's ESLint max-lines for src/**: 200, skipBlankLines and skipComments. */
const MAX_LINES = 200;
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const flag = process.argv[2];
if (flag !== undefined && flag !== '--check') {
  console.log('hidden-parts format: exit 2 USAGE: npm run format [-- --check]');
  process.exit(2);
}
const check = flag === '--check';

const tsUnder = (dir, out = []) => {
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) tsUnder(path, out);
    else if (name.endsWith('.ts')) out.push(path);
  }
  return out;
};

/** Lines ESLint's max-lines counts: not blank, and not only a comment. */
function counted(text) {
  let [n, block] = [0, false];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (block) {
      if (line.includes('*/')) block = false;
      if (!line.includes('*/') || !line.slice(line.indexOf('*/') + 2).trim()) continue;
    }
    if (!line || line.startsWith('//')) continue;
    if (line.startsWith('/*')) {
      if (!line.includes('*/')) block = true;
      if (block || !line.slice(line.indexOf('*/') + 2).trim()) continue;
    }
    n++;
  }
  return n;
}

const bad = [];
const files = [...tsUnder(join(ROOT, 'src')), ...tsUnder(join(ROOT, 'scripts', 'fixtures'))];
for (const file of files) {
  const name = relative(ROOT, file);
  const text = readFileSync(file, 'utf8');
  const options = { ...(await prettier.resolveConfig(file)), filepath: file };
  const pretty = await prettier.format(text, options);
  if (pretty !== text) {
    if (check) bad.push(`${name}: not formatted (npm run format, or npm run part:done)`);
    else writeFileSync(file, pretty);
  }
  const n = counted(pretty);
  if (n > MAX_LINES) bad.push(`${name}: ${n} lines of code, over the site's ${MAX_LINES} (split it: a part file by kind)`);
}
for (const b of bad) console.log(`  ${b}`);
console.log(
  bad.length
    ? `hidden-parts format: exit 1 FAILED: ${bad.length} file(s)`
    : `hidden-parts format: exit 0 OK: ${files.length} files formatted, each at most ${MAX_LINES} lines of code`,
);
process.exit(bad.length ? 1 : 0);
