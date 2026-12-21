import { execFileSync } from 'node:child_process';
import { QUESTIONS, ROUND_TIERS } from '../worker/questions.ts';

let bad = 0;
const ids = new Set();
for (const x of QUESTIONS) {
  if (ids.has(x.id)) { console.log('duplicate id', x.id); bad++; }
  ids.add(x.id);
  if (new Set(x.choices).size !== 4) { console.log('duplicate choices', x.id); bad++; }
  const out = x.lang === 'py'
    ? execFileSync('python3', ['-c', x.code]).toString()
    : execFileSync('node', ['-e', x.code]).toString();
  if (out.trimEnd() !== x.choices[0]) { console.log(`${x.id}: expected ${JSON.stringify(x.choices[0])}, got ${JSON.stringify(out.trimEnd())}`); bad++; }
}
const tiers = [1, 2, 3].map((t) => QUESTIONS.filter((x) => x.tier === t).length);
const need = [1, 2, 3].map((t) => ROUND_TIERS.filter((x) => x === t).length);
if (tiers.some((n, i) => n < need[i])) { console.log('not enough questions per tier'); bad++; }
console.log(`${QUESTIONS.length} questions (tiers ${tiers.join('/')}), ${bad} problems`);
process.exit(bad ? 1 : 0);
