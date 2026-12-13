import type { WASI } from "@runno/wasi";

export type ReadLine = (
  output: string,
  replay: boolean,
) => Promise<string | null>;
export interface Terminal {
  read: ReadLine;
  write?: (text: string) => void;
}
type JSPI = {
  Suspending?: new (callback: Function) => WebAssembly.ImportValue;
  promising?: (fn: Function) => () => Promise<void>;
};
const jspi = WebAssembly as JSPI;
export function supportsSuspension() {
  return !!(jspi.Suspending && jspi.promising);
}

// Only student commands use asynchronous imports. Runno starts the compiler,
// linker and checked solutions synchronously as before.
export async function startTerminal(
  wasi: WASI,
  module: WebAssembly.Module,
  read: (...args: Parameters<WASI["fd_read"]>) => Promise<number>,
) {
  const imports = wasi.getImportObject();
  const exit = { code: 0 };
  for (const namespace of Object.values(imports)) {
    const api: WebAssembly.ModuleImports = namespace;
    api.fd_read = new jspi.Suspending!(read);
    api.proc_exit = (code: number) => {
      exit.code = code;
      throw exit;
    };
  }
  const instance = await WebAssembly.instantiate(module, imports);
  wasi.module = module;
  wasi.instance = instance;
  wasi.memory = instance.exports.memory as WebAssembly.Memory;
  wasi.hasBeenInitialized = true;
  try {
    await jspi.promising!(instance.exports._start as Function)();
  } catch (error) {
    if (error instanceof WebAssembly.RuntimeError) exit.code = 134;
    else if (error !== exit) throw error;
  }
  return { exitCode: exit.code, fs: wasi.drive.fs };
}

// Compatibility path for browsers without JSPI. Discard each partial virtual
// filesystem, reuse the compiled module, and check deterministic prompt order.
export class NeedLine {
  readonly prompt: string;
  constructor(prompt: string) {
    this.prompt = prompt;
  }
}
export async function replayLines<T>(
  execute: (lines: (string | null)[]) => Promise<T>,
  terminal: Terminal,
) {
  const lines: (string | null)[] = [];
  let last = "";
  for (;;) {
    try {
      return await execute(lines);
    } catch (error) {
      if (!(error instanceof NeedLine)) throw error;
      if (!error.prompt.startsWith(last))
        throw Error(
          "Program output changed during replay. Use a JSPI browser for non-deterministic input.",
        );
      if (lines.length >= 256) throw Error("Replay limit reached (256 lines).");
      last = error.prompt;
      const line = await terminal.read(last, true);
      lines.push(line);
      if (line !== null) last += line;
    }
  }
}
