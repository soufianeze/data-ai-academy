/* Exécute du code Python dans le navigateur avec Pyodide, dans un Web Worker de type module :
   l'interface reste fluide et une boucle infinie peut être interrompue (terminate). */

let pyodidePromise = null;

const FIGURES_SNIPPET = `
import sys
_figures_ = []
if "matplotlib.pyplot" in sys.modules:
    import base64, io
    import matplotlib.pyplot as _plt
    for _num in _plt.get_fignums():
        _buf = io.BytesIO()
        _plt.figure(_num).savefig(_buf, format="png", bbox_inches="tight", dpi=110)
        _figures_.append(base64.b64encode(_buf.getvalue()).decode())
    _plt.close("all")
_figures_
`;

function load(indexURL) {
  if (!pyodidePromise) {
    pyodidePromise = (async () => {
      const { loadPyodide } = await import(`${indexURL}pyodide.mjs`);
      const pyodide = await loadPyodide({ indexURL });
      pyodide.setStdin({
        stdin: () => {
          throw new Error("input() n'est pas disponible dans l'éditeur en ligne : affectez directement une valeur.");
        },
      });
      await pyodide.runPythonAsync('import os\nos.environ["MPLBACKEND"] = "AGG"');
      return pyodide;
    })();
    pyodidePromise.catch(() => {
      pyodidePromise = null;
    });
  }
  return pyodidePromise;
}

function cleanTraceback(message) {
  const lines = String(message).split("\n");
  const start = lines.findIndex((line) => line.includes('File "<exec>"'));
  const kept = start >= 0 ? ["Traceback (most recent call last):", ...lines.slice(start)] : lines;
  return kept.join("\n").trim();
}

function lastLine(message) {
  const lines = String(message).trim().split("\n");
  return lines[lines.length - 1] || String(message);
}

function friendlyCheckError(message) {
  const line = lastLine(message);
  if (line.startsWith("AssertionError")) {
    const text = line.replace(/^AssertionError:?\s*/, "");
    return text || "Un test automatique n'est pas satisfait.";
  }
  const nameError = line.match(/^NameError: name '(.+)' is not defined/);
  if (nameError) return `La variable « ${nameError[1]} » n'existe pas : créez-la dans votre code.`;
  return `Le test n'a pas pu s'exécuter : ${line}`;
}

self.onmessage = async (event) => {
  const { id, type, indexURL, code, check, files } = event.data;
  if (type === "init") {
    try {
      await load(indexURL);
      self.postMessage({ id, ready: true });
    } catch (error) {
      self.postMessage({ id, loadError: true, error: `Python n'a pas pu être chargé : ${error.message}` });
    }
    return;
  }

  let pyodide;
  try {
    pyodide = await load(indexURL);
  } catch (error) {
    self.postMessage({ id, loadError: true, error: `Python n'a pas pu être chargé : ${error.message}` });
    return;
  }

  let stdout = "";
  let stderr = "";
  pyodide.setStdout({ batched: (text) => (stdout += `${text}\n`) });
  pyodide.setStderr({ batched: (text) => (stderr += `${text}\n`) });
  const started = performance.now();
  const globals = pyodide.globals.get("dict")();
  let error = null;
  let checkPassed = null;
  let checkMessage = null;
  let figures = [];

  try {
    for (const file of files || []) {
      const response = await fetch(file.url, { credentials: "include" });
      if (response.ok) pyodide.FS.writeFile(file.name, new Uint8Array(await response.arrayBuffer()));
    }
    await pyodide.loadPackagesFromImports(code);
    await pyodide.runPythonAsync(code, { globals });
  } catch (err) {
    error = cleanTraceback(err.message);
  }

  if (check && !error) {
    try {
      globals.set("_sortie_", stdout);
      globals.set("_code_", code);
      await pyodide.runPythonAsync(check, { globals });
      checkPassed = true;
    } catch (err) {
      checkPassed = false;
      checkMessage = friendlyCheckError(err.message);
    }
  }

  try {
    const result = await pyodide.runPythonAsync(FIGURES_SNIPPET, { globals });
    figures = result ? result.toJs() : [];
    if (result && result.destroy) result.destroy();
  } catch {
    figures = [];
  }
  globals.destroy();

  self.postMessage({
    id,
    stdout,
    stderr,
    error,
    checkPassed,
    checkMessage,
    figures,
    durationMs: Math.round(performance.now() - started),
  });
};
