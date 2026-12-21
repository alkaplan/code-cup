import { type Problem, sameValue } from '../shared/problems';

export type Lang = 'py' | 'js';
export interface TestResult { args: unknown[]; expected: unknown; got?: unknown; error?: string; pass: boolean; none?: boolean }
export interface RunResult { error?: string; results: TestResult[]; logs: string[]; timeout?: boolean }

const TIMEOUT_MS = 4000;

class Sandbox {
  private w?: Worker;
  private readyP?: Promise<void>;
  constructor(private url: string, private waitsForReady: boolean) {}

  warm() {
    if (this.w) return this.readyP!;
    this.w = new Worker(this.url, { type: 'module' });
    this.readyP = this.waitsForReady
      ? new Promise((res, rej) => {
          const w = this.w!;
          const on = (e: MessageEvent) => {
            if ('ready' in e.data) {
              w.removeEventListener('message', on);
              e.data.ready ? res() : rej(new Error(e.data.error));
            }
          };
          w.addEventListener('message', on);
        })
      : Promise.resolve();
    this.readyP.catch(() => this.reset());
    return this.readyP;
  }

  reset() {
    this.w?.terminate();
    this.w = undefined;
    this.readyP = undefined;
  }

  async run(payload: unknown): Promise<any> {
    await this.warm();
    const w = this.w!;
    return new Promise((resolve) => {
      const t = setTimeout(() => {
        w.removeEventListener('message', on);
        this.reset();
        this.warm().catch(() => {});
        resolve({ timeout: true });
      }, TIMEOUT_MS);
      const on = (e: MessageEvent) => {
        if ('ready' in e.data) return;
        clearTimeout(t);
        w.removeEventListener('message', on);
        resolve(e.data);
      };
      w.addEventListener('message', on);
      w.postMessage(payload);
    });
  }
}

const sandboxes: Record<Lang, Sandbox> = {
  js: new Sandbox('/js-worker.js', false),
  py: new Sandbox('/py-worker.js', true),
};

export const warm = (lang: Lang) => sandboxes[lang].warm().catch(() => {});

export async function runCode(lang: Lang, problem: Problem, code: string, tests: Problem['tests']): Promise<RunResult> {
  const fn = lang === 'py' ? problem.py : problem.js;
  const raw = await sandboxes[lang].run({ code, fn, tests: tests.map((t) => t[0]) });
  if (raw.timeout) return { timeout: true, error: 'Took longer than 4 seconds. Is there an endless loop?', results: [], logs: [] };
  const results: TestResult[] = (raw.results || []).map((r: any, i: number) => ({
    args: tests[i][0],
    expected: tests[i][1],
    got: r.got,
    error: r.error,
    none: r.undef,
    pass: !r.error && sameValue(r.got, tests[i][1]),
  }));
  return { error: raw.error, results, logs: raw.logs || [] };
}

export function fmt(v: unknown, lang: Lang): string {
  if (v === null || v === undefined) return lang === 'py' ? 'None' : 'null';
  if (typeof v === 'boolean') return lang === 'py' ? (v ? 'True' : 'False') : String(v);
  if (typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'number') return String(v);
  if (Array.isArray(v)) return '[' + v.map((x) => fmt(x, lang)).join(', ') + ']';
  if (typeof v === 'object') {
    const e = Object.entries(v as object);
    if (!e.length) return '{}';
    return '{' + e.map(([k, x]) => (lang === 'py' ? JSON.stringify(k) : /^[a-z_]\w*$/i.test(k) ? k : JSON.stringify(k)) + ': ' + fmt(x, lang)).join(', ') + '}';
  }
  return String(v);
}

export function call(problem: Problem, args: unknown[], lang: Lang) {
  return `${lang === 'py' ? problem.py : problem.js}(${args.map((a) => fmt(a, lang)).join(', ')})`;
}

export function starter(problem: Problem, lang: Lang) {
  return lang === 'py'
    ? `def ${problem.py}(${problem.params.join(', ')}):\n    `
    : `function ${problem.js}(${problem.params.join(', ')}) {\n  \n}\n`;
}
