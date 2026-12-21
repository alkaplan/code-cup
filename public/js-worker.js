self.onmessage = (e) => {
  const { code, fn, tests } = e.data;
  const logs = [];
  const fmt = (a) => (typeof a === 'string' ? a : (() => { try { return JSON.stringify(a); } catch { return String(a); } })());
  console.log = (...a) => { if (logs.length < 50) logs.push(a.map(fmt).join(' ')); };
  let f;
  try {
    f = new Function(code + `\n;return typeof ${fn} === 'function' ? ${fn} : undefined;`)();
  } catch (err) {
    return self.postMessage({ error: `${err.name}: ${err.message}`, results: [], logs });
  }
  if (!f) return self.postMessage({ error: `Couldn't find a function named ${fn}`, results: [], logs });
  const results = tests.map((args) => {
    try {
      const got = f(...structuredClone(args));
      return { got: got === undefined ? null : JSON.parse(JSON.stringify(got) ?? 'null'), undef: got === undefined };
    } catch (err) {
      return { error: `${err && err.name ? err.name : 'Error'}: ${err && err.message !== undefined ? err.message : err}` };
    }
  });
  self.postMessage({ results, logs });
};
