// Finds the parts that can stand for a concept: each word is looked for in a part's labels (a point), then in
// its id, name and what it depicts (half a point). Use it before adding a part: reuse what is there.
//   npm run search -- admission budget ledger
// Exit codes: 0 parts found, 1 none found (add a part, with its labels, or try other words), 2 no words given.
import { entryOf, partOf, search } from '../src/catalogue.ts';

const words = process.argv.slice(2);
if (!words.length) {
  console.error('usage: npm run search -- <word> [<word> ...]');
  console.log('hidden-parts search: exit 2 USAGE');
  process.exit(2);
}
const hits = search(words);
for (const h of hits) {
  const part = partOf(h.id);
  const e = part ? entryOf(part) : null;
  console.log(`${h.score.toFixed(1)}  ${h.id}  ${e ? `${e.size.join(' × ')} m, stands on ${e.stands}` : ''}`);
  console.log(`     ${h.labels.join(', ')}`);
}
console.log(
  hits.length
    ? `hidden-parts search: exit 0 OK: ${hits.length} part(s)`
    : 'hidden-parts search: exit 1 NONE: no part carries these words',
);
process.exit(hits.length ? 0 : 1);
