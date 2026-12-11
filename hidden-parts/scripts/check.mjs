// The library's own check: every part passes its audit (named, labelled, sized truly, a footprint, anchors and
// supports inside it, movers as declared, hot pieces drawn hot, its drawing inside its box at its default,
// least and largest params) and no two parts share an id.
//   npm run check   (in hidden-parts/; this is one of its steps)
// Exit codes: 0 every part passes, 1 a part does not (each finding listed), 2 the catalogue could not be read.
import { auditCatalogue } from '../src/audit.ts';
import { PARTS } from '../src/catalogue.ts';

let findings;
try {
  findings = auditCatalogue(PARTS);
} catch (e) {
  console.error(`hidden-parts check: could not audit the catalogue: ${e instanceof Error ? e.message : e}`);
  console.log('hidden-parts check: exit 2 CANNOT: the catalogue could not be read');
  process.exit(2);
}
for (const f of findings) console.log(`  ${f}`);
if (!PARTS.length) findings.push('[name] the catalogue is empty: a check of nothing is not a pass');
const code = findings.length ? 1 : 0;
console.log(
  code
    ? `hidden-parts check: exit 1 FAILED: ${findings.length} finding(s) in ${PARTS.length} parts`
    : `hidden-parts check: exit 0 OK: ${PARTS.length} parts pass`,
);
process.exit(code);
