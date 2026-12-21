// Checks every problem's tests against reference solutions in both languages.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const here = new URL('.', import.meta.url).pathname;
const src = readFileSync(join(here, '../shared/problems.ts'), 'utf8');
const dir = mkdtempSync(join(tmpdir(), 'cc-'));
const js = src.replace(/export type[^\n]*\n/g, '').replace(/export interface Problem \{[\s\S]*?\n\}\n/, '')
  .replace(/: Problem\[\]/g, '').replace(/\): Problem =>/g, ') =>').replace(/: \[Value\[\], Value\]\[\]/g, '')
  .replace(/: (string\[\]|string|1 \| 2 \| 3|unknown)/g, '').replace(/ as const/g, '')
  .replace(/\(a as any\)/g, 'a').replace(/\(b as any\)/g, 'b').replace(/\(b as object\)/g, 'b').replace(/: boolean/g, '');
writeFileSync(join(dir, 'p.mjs'), js);
const { PROBLEMS, sameValue } = await import(join(dir, 'p.mjs'));
const sol = new Function(readFileSync(join(here, 'solutions.js'), 'utf8') + '\nreturn {' + PROBLEMS.map((p) => p.js).join(',') + '};')();

let bad = 0;
for (const p of PROBLEMS) {
  for (const [args, want] of p.tests) {
    const got = sol[p.js](...structuredClone(args));
    if (!sameValue(JSON.parse(JSON.stringify(got)), want)) { bad++; console.log('JS', p.id, JSON.stringify(args), 'got', JSON.stringify(got), 'want', JSON.stringify(want)); }
  }
}
const py = execFileSync('python3', ['-c', `
import json, sys
sys.path.insert(0, ${JSON.stringify(here)})
import solutions as s
probs = json.load(sys.stdin)
print(json.dumps([[getattr(s, p['py'])(*args) for args, _ in p['tests']] for p in probs]))
`], { input: JSON.stringify(PROBLEMS) }).toString();
JSON.parse(py).forEach((outs, i) => {
  const p = PROBLEMS[i];
  outs.forEach((got, j) => {
    if (!sameValue(got, p.tests[j][1])) { bad++; console.log('PY', p.id, JSON.stringify(p.tests[j][0]), 'got', JSON.stringify(got), 'want', JSON.stringify(p.tests[j][1])); }
  });
});
const tiers = [1, 2, 3].map((t) => PROBLEMS.filter((p) => p.tier === t).length);
console.log(`${PROBLEMS.length} problems (tiers ${tiers.join('/')}), ${bad} mismatches`);
if (bad) process.exit(1);
