const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';
const { loadPyodide } = await import(PYODIDE + 'pyodide.mjs');
const HARNESS = `
import json, traceback, sys, io

def __codecup_run(code, fn, tests_json):
    out = {"results": [], "logs": ""}
    buf = io.StringIO()
    old = sys.stdout
    sys.stdout = buf
    try:
        __codecup_body(code, fn, tests_json, out)
    finally:
        sys.stdout = old
    out["logs"] = buf.getvalue()[:4000]
    return json.dumps(out)

def __codecup_body(code, fn, tests_json, out):
    if True:
        ns = {"__name__": "solution"}
        try:
            exec(compile(code, "solution.py", "exec"), ns)
        except BaseException as e:
            out["error"] = __codecup_err(e)
            return
        f = ns.get(fn)
        if not callable(f):
            out["error"] = "Couldn't find a function named " + fn
            return
        for args in json.loads(tests_json):
            try:
                got = f(*args)
                try:
                    out["results"].append({"got": json.loads(json.dumps(got, default=__codecup_default)), "undef": got is None})
                except Exception:
                    out["results"].append({"got": repr(got)})
            except BaseException as e:
                out["results"].append({"error": __codecup_err(e)})

def __codecup_default(o):
    if isinstance(o, (set, frozenset, tuple)):
        return list(o)
    raise TypeError("can't compare a " + type(o).__name__)

def __codecup_err(e):
    line = None
    for fr in traceback.extract_tb(e.__traceback__):
        if fr.filename == "solution.py":
            line = fr.lineno
    if isinstance(e, SyntaxError):
        line = e.lineno
        msg = "SyntaxError: " + str(e.msg)
    else:
        msg = type(e).__name__ + ": " + str(e)
    return ("Line %d: " % line if line else "") + msg
`;
const ready = (async () => {
  const py = await loadPyodide({ indexURL: PYODIDE });
  py.runPython(HARNESS);
  return py;
})();
ready.then(() => self.postMessage({ ready: true }), (e) => self.postMessage({ ready: false, error: String(e) }));
self.onmessage = async (e) => {
  const { code, fn, tests } = e.data;
  const py = await ready;
  const run = py.globals.get('__codecup_run');
  const res = JSON.parse(run(code, fn, JSON.stringify(tests)));
  run.destroy();
  if (res.logs) res.logs = res.logs.replace(/\n$/, '').split('\n'); else res.logs = [];
  self.postMessage(res);
};
