export interface ReviewRequest {
  files: Record<string, string>;
  filename: string;
  assetBase: string;
  download: boolean;
}
export type ReviewReply =
  | { status: "ready"; diagnostics: string }
  | { status: "uncached" | "unavailable" };

// Keep a single front end per open workspace. Settled edits may supersede
// queued checks while the worker is preparing. An interactive run has priority.
export class ReviewCompiler {
  private worker?: Worker;
  private pending?: Promise<ReviewReply>;
  private finish?: (reply: ReviewReply) => void;

  async check(
    files: Record<string, string>,
    filename: string,
    download: boolean,
    signal: AbortSignal,
  ) {
    while (this.pending && !signal.aborted) await this.pending;
    if (signal.aborted) return;
    this.worker ??= new Worker(new URL("./review.worker.ts", import.meta.url), {
      type: "module",
    });
    const worker = this.worker;
    const request: ReviewRequest = {
      files,
      filename,
      download,
      assetBase: new URL("./runtime/", document.baseURI).href,
    };
    const result = new Promise<ReviewReply>((resolve) => {
      const timeout = setTimeout(
        () => this.dispose(),
        download ? 150_000 : 15_000,
      );
      this.finish = (reply) => {
        clearTimeout(timeout);
        worker.onmessage = null;
        worker.onerror = null;
        this.finish = undefined;
        this.pending = undefined;
        resolve(reply);
      };
      worker.onmessage = ({ data }: MessageEvent<ReviewReply>) =>
        this.finish?.(data);
      worker.onerror = () => this.dispose();
    });
    this.pending = result;
    try {
      worker.postMessage(request);
    } catch {
      this.dispose();
    }
    return result;
  }

  dispose() {
    this.worker?.terminate();
    this.worker = undefined;
    this.finish?.({ status: "unavailable" });
  }
}
