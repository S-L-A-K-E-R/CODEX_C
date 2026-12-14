import { useEffect, useRef, useState } from "react";
import { inspect, type Finding } from "./inspect.ts";
import { ReviewCompiler, type ReviewReply } from "../runtime/reviewClient.ts";

type Files = Record<string, string>;
type Snapshot = {
  files: Files;
  filename: string;
  runDiagnostics?: string;
  diagnostics: string;
  findings: Finding[];
};

export function useReview(
  files: Files,
  filename: string,
  runDiagnostics: string | undefined,
  paused: boolean,
) {
  const [compiler] = useState(() => new ReviewCompiler());
  const [requests, request] = useState(0);
  const attempted = useRef(0);
  const [status, setStatus] = useState<ReviewReply["status"] | "checking">(
    "checking",
  );
  const [snapshot, setSnapshot] = useState<Snapshot>();
  useEffect(() => () => compiler.dispose(), [compiler]);
  useEffect(() => {
    if (paused || !/\.[ch]$/.test(filename)) {
      compiler.dispose();
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    let controller: AbortController;
    function schedule() {
      clearTimeout(timer);
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      if (document.hidden) return;
      const publish = (diagnostics: string) => {
        if (!signal.aborted)
          setSnapshot({
            files,
            filename,
            runDiagnostics,
            diagnostics,
            findings: inspect(files[filename], filename, diagnostics),
          });
      };
      timer = setTimeout(
        async () => {
          publish(runDiagnostics ?? "");
          if (runDiagnostics !== undefined) {
            setStatus("ready");
            return;
          }
          try {
            const download = requests > attempted.current;
            if (download) attempted.current = requests;
            const result = await compiler.check(
              files,
              filename,
              download,
              signal,
            );
            if (!result || signal.aborted) return;
            setStatus(result.status);
            if (result.status === "ready") publish(result.diagnostics);
          } catch {
            if (!signal.aborted) setStatus("unavailable");
          }
        },
        runDiagnostics !== undefined ? 0 : 1100,
      );
    }
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      clearTimeout(timer);
      controller.abort();
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [files, filename, runDiagnostics, paused, compiler, requests]);
  // Any sibling header or source can change the meaning of this file.
  const current =
    !paused &&
    snapshot?.files === files &&
    snapshot.filename === filename &&
    snapshot.runDiagnostics === runDiagnostics
      ? snapshot
      : undefined;
  return {
    findings: current?.findings,
    diagnostics: runDiagnostics ?? current?.diagnostics ?? "",
    status,
    enable: () => {
      setStatus("checking");
      request((n) => n + 1);
    },
  };
}
