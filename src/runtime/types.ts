export type OutputComparison = "exact" | "line-padding" | "line-fields";

export interface TestCase {
  label: string;
  input: string;
  output: string;
  /** Opt in only when horizontal whitespace is not part of the task. */
  comparison?: OutputComparison;
}
export interface ProgramResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  durationMs?: number;
  files: Record<string, string>;
}
export interface CheckResult extends ProgramResult {
  label: string;
  input: string;
  expected: string;
  passed: boolean;
}
export interface DownloadProgress {
  loadedBytes: number;
  // Total is only reported when every asset has a measurable size.
  totalBytes?: number;
}
export interface RunRequest {
  files: Record<string, string>;
  inputs: string[];
  assetBase: string;
  interactive?: boolean;
}
export interface RunResponse {
  results: ProgramResult[];
  diagnostics: string;
  error?: string;
  phase?: string;
}
export const normaliseOutput = (value: string) =>
  value.replace(/\r\n/g, "\n").replace(/\n$/, "");
export function comparisonLines(
  value: string,
  comparison: OutputComparison = "exact",
) {
  return normaliseOutput(value)
    .split("\n")
    .map((line) => {
      if (comparison === "exact") return line;
      const trimmed = line.replace(/^[ \t]+|[ \t]+$/g, "");
      return comparison === "line-fields"
        ? trimmed.replace(/[ \t]+/g, " ")
        : trimmed;
    });
}
export const matchesOutput = (
  actual: string,
  expected: string,
  comparison: OutputComparison = "exact",
) => {
  return (
    comparisonLines(actual, comparison).join("\n") ===
    comparisonLines(expected, comparison).join("\n")
  );
};
