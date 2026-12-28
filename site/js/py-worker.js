// Worker for createRunner (checker.js): posts {id: 0, ready} or {id: 0, failed}, then answers each {id, code} with {id, error, fatal, output}.
// A program that imports a data library first gets {id, loading, what}, or {id, unavailable} if the library cannot be fetched.
// While files arrive: {got, all}, the bytes of this download as the net sends them. No id, so that nothing takes it for an answer.
const BASE = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/';
const WASM = 10105545; // pyodide.asm.wasm unpacked: it is sent at a third of that size, but read here unpacked

let part = { got: 0, all: 0 }, told = 0;
const count = async (reader, size, scale, mine) => {
  let got = 0;
  if (!mine.all) told = Date.now(); // files the browser has saved arrive at once: nothing to tell
  mine.all += size;
  for (;;) {
    const { done, value } = await reader.read(), now = done ? size : Math.min(size, got + value.length * scale);
    mine.got += now - got;
    got = now;
    const news = { got: Math.round(mine.got), all: mine.all };
    if (mine === part && (Date.now() - told > 250 || news.got === news.all)) {
      told = Date.now();
      postMessage(news);
    }
    if (done) return;
  }
};
// Pyodide says nothing about its downloads, so a copy of each is counted.
const get = globalThis.fetch;
const sumOf = async bytes => `sha256-${btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))))}`;
globalThis.fetch = async (url, options) => {
  const counted = String(url).startsWith(BASE);
  // Asked to check a library file's sum, a browser hands over nothing before the whole file is here. So the sum is checked below.
  const sum = counted && globalThis.crypto?.subtle && options?.integrity;
  const reply = await get(url, sum ? { ...options, integrity: '' } : options), size = Number(reply.headers.get('content-length'));
  if (counted && reply.ok && reply.body && size)
    count(reply.clone().body.getReader(), size, String(url).endsWith('.wasm') ? size / WASM : 1, part).catch(() => {});
  if (!sum || !reply.ok) return reply;
  const bytes = await reply.arrayBuffer();
  if (await sumOf(bytes) !== sum) throw new TypeError(`Damaged file: ${url}`);
  return new Response(bytes);
};

(async () => {
  importScripts(BASE + 'pyodide.js');
  const py = await loadPyodide();
  // Printed text of the current program, capped so a printing loop cannot fill memory.
  let output = '', decoder = new TextDecoder(); // libraries may print while they load, before any program
  py.setStdout({ write: bytes => {
    if (output.length < 2000) output = (output + decoder.decode(bytes, { stream: true })).slice(0, 2000);
    return bytes.length;
  } });
  const flush = () => { try { py.runPython('import sys; sys.stdout.flush()'); } catch {} };
  // Downloaded and imported once, outside the program's time limit.
  const ready = new Set();
  // requests is the site's own stand-in file, not a download: there is no internet to ask.
  const PACKAGES = { sqlite3: 'sqlite3', numpy: 'numpy', pandas: 'pandas', bs4: 'beautifulsoup4', matplotlib: 'matplotlib', requests: '../py/requests.py' }; // import name: download name
  const own = async path => {
    const reply = await fetch(path);
    if (!reply.ok) throw new Error(path);
    py.FS.writeFile('requests.py', await reply.text());
    py.runPython('import importlib; importlib.invalidate_caches()');
  };
  const prepare = async (id, code) => {
    const needed = Object.keys(PACKAGES).filter(name => !ready.has(name) &&
      new RegExp(`^\\s*(import|from)\\s+${name}\\b`, 'm').test(code));
    if (!needed.length) return true;
    for (const name of needed) {
      part = { got: 0, all: 0 };
      postMessage({ id, loading: true, what: name });
      try {
        await (name === 'requests' ? own(PACKAGES[name]) : py.loadPackage(PACKAGES[name]));
        // A worker has no screen, so Matplotlib must draw into memory.
        py.runPython(name === 'matplotlib' ? 'import os; os.environ["MPLBACKEND"] = "Agg"\nimport matplotlib.pyplot' : `import ${name}`);
        ready.add(name);
      } catch {
        postMessage({ id, unavailable: name });
        return false;
      }
    }
    postMessage({ id, loading: false });
    return true;
  };
  // The current chart as base64 PNG ('' if none), then every chart is closed.
  const chart = () => {
    if (!ready.has('matplotlib')) return '';
    try {
      return py.runPython(`def _chart():
    import base64, io
    import matplotlib.pyplot as plt
    if not plt.get_fignums():
        return ""
    out = io.BytesIO()
    plt.gcf().savefig(out, format="png", dpi=90, bbox_inches="tight")
    plt.close("all")
    return base64.b64encode(out.getvalue()).decode()
_chart()`);
    } catch { return ''; }
  };
  // The program's own line numbers in the last traceback, outermost call first (an earlier one is an error the program caught).
  const linesOf = text => [...text.slice(Math.max(0, text.lastIndexOf('Traceback (most recent'))).matchAll(/File "<exec>", line (\d+)/g)].map(m => Number(m[1]));
  onmessage = async ({ data: { id, code } }) => {
    if (!await prepare(id, code)) return;
    let globals;
    output = '';
    decoder = new TextDecoder();
    try {
      // Fresh for each program, and named as a file run directly is: without this __name__ is 'builtins'.
      globals = py.toPy(new Map([['__name__', '__main__']]));
      py.runPython(code, { globals });
      flush();
      postMessage({ id, error: '', output, image: chart() });
    } catch (e) {
      // Anything but a Python error means the interpreter itself broke. `error` must not be empty: that means success.
      flush();
      const text = String(e.message).trim();
      postMessage({ id, output, error: text.split('\n').pop() || e.name || 'Error', lines: linesOf(text), fatal: e.name !== 'PythonError' });
    } finally { globals?.destroy(); }
  };
  postMessage({ id: 0, ready: true });
})().catch(e => postMessage({ id: 0, failed: String(e) }));
