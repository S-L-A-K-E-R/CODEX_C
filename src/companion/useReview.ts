import { useEffect, useState } from "react";
import { inspect, type Finding } from "./inspect.ts";

type Snapshot = {
  source: string;
  filename: string;
  diagnostics: string;
  findings: Finding[];
};

// Schedule one local scan per settled edit, never a periodic compiler or model run.
export function useReview(
  source: string,
  filename: string,
  diagnostics: string,
  paused: boolean,
) {
  const [snapshot, setSnapshot] = useState<Snapshot>();
  useEffect(() => {
    if (paused || !/\.[ch]$/i.test(filename)) return;
    let timer: number;
    function schedule() {
      window.clearTimeout(timer);
      if (!document.hidden)
        timer = window.setTimeout(
          () => {
            setSnapshot({
              source,
              filename,
              diagnostics,
              findings: inspect(source, filename, diagnostics),
            });
          },
          diagnostics ? 0 : 1100,
        );
    }
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [source, filename, diagnostics, paused]);
  // Reject the previous file's result synchronously, including while debouncing.
  if (
    !paused &&
    snapshot?.source === source &&
    snapshot.filename === filename &&
    snapshot.diagnostics === diagnostics
  )
    return snapshot.findings;
}
