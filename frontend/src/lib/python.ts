"use client";

/** Client de l'interpréteur Python du navigateur (Pyodide dans un Web Worker). */

export interface RunResult {
  stdout: string;
  stderr: string;
  error: string | null;
  checkPassed: boolean | null;
  checkMessage: string | null;
  figures: string[];
  durationMs: number;
  timedOut?: boolean;
  loadError?: boolean;
}

export interface RunOptions {
  check?: string | null;
  files?: { name: string; url: string }[];
  timeoutMs?: number;
}

export const PYODIDE_URL =
  process.env.NEXT_PUBLIC_PYODIDE_URL ?? "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";

type Listener = (state: RunnerState) => void;
export type RunnerState = "idle" | "loading" | "ready" | "error";

class PythonRunner {
  private worker: Worker | null = null;
  private counter = 0;
  private pending = new Map<number, (data: RunResult & { ready?: boolean }) => void>();
  private readyPromise: Promise<void> | null = null;
  private listeners = new Set<Listener>();
  state: RunnerState = "idle";

  subscribe(listener: Listener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private setState(state: RunnerState) {
    this.state = state;
    this.listeners.forEach((listener) => listener(state));
  }

  private spawn(): Worker {
    const worker = new Worker("/pyodide-worker.mjs", { type: "module" });
    worker.onmessage = (event: MessageEvent) => {
      const resolve = this.pending.get(event.data.id);
      if (resolve) {
        this.pending.delete(event.data.id);
        resolve(event.data);
      }
    };
    this.worker = worker;
    return worker;
  }

  private send(message: Record<string, unknown>): Promise<RunResult & { ready?: boolean }> {
    const worker = this.worker ?? this.spawn();
    const id = ++this.counter;
    return new Promise((resolve) => {
      this.pending.set(id, resolve);
      worker.postMessage({ ...message, id, indexURL: PYODIDE_URL });
    });
  }

  /** Charge Python (une seule fois). */
  init(): Promise<void> {
    if (!this.readyPromise) {
      this.setState("loading");
      this.readyPromise = this.send({ type: "init" }).then((data) => {
        if (data.loadError) {
          this.readyPromise = null;
          this.worker?.terminate();
          this.worker = null;
          this.setState("error");
          throw new Error(data.error ?? "Chargement de Python impossible.");
        }
        this.setState("ready");
      });
    }
    return this.readyPromise;
  }

  private reset() {
    this.worker?.terminate();
    this.worker = null;
    this.readyPromise = null;
    this.pending.forEach((resolve) =>
      resolve({ stdout: "", stderr: "", error: "Exécution annulée.", checkPassed: null, checkMessage: null, figures: [], durationMs: 0 }),
    );
    this.pending.clear();
    this.setState("idle");
  }

  async run(code: string, options: RunOptions = {}): Promise<RunResult> {
    try {
      await this.init();
    } catch (error) {
      return {
        stdout: "",
        stderr: "",
        error: `${(error as Error).message} Vérifiez votre connexion : l'éditeur télécharge Python au premier lancement.`,
        checkPassed: null,
        checkMessage: null,
        figures: [],
        durationMs: 0,
        loadError: true,
      };
    }
    const timeoutMs = options.timeoutMs ?? 15000;
    const execution = this.send({ type: "run", code, check: options.check ?? null, files: options.files ?? [] });
    const timeout = new Promise<RunResult>((resolve) =>
      setTimeout(
        () =>
          resolve({
            stdout: "",
            stderr: "",
            error: `Exécution interrompue après ${timeoutMs / 1000} s. Vérifiez qu'aucune boucle ne tourne indéfiniment.`,
            checkPassed: null,
            checkMessage: null,
            figures: [],
            durationMs: timeoutMs,
            timedOut: true,
          }),
        timeoutMs,
      ),
    );
    const result = await Promise.race([execution, timeout]);
    if (result.timedOut) this.reset();
    return result;
  }
}

let runner: PythonRunner | null = null;

export function getRunner(): PythonRunner {
  if (!runner) runner = new PythonRunner();
  return runner;
}
