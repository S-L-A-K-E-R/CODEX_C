// Small interactive examples only. Grading always uses the shared test cases.
export const previews: Record<
  string,
  { min: number; max: number; show: (n: number) => string }
> = {
  "personal-pass": {
    min: 1,
    max: 9999,
    show: (n) => "CODEX C\nPassenger: " + n + "\nStatus: ready\n",
  },
  "banner-badge": {
    min: 0,
    max: 99,
    show: (n) =>
      "========\n= C:" + String(n).padStart(2, "0") + " =\n========\n",
  },
  clockwork: {
    min: 0,
    max: 1000000,
    show: (n) =>
      Math.floor(n / 3600) +
      " h " +
      (Math.floor(n / 60) % 60) +
      " min " +
      (n % 60) +
      " sec\n",
  },
  "lift-check": {
    min: 0,
    max: 1000,
    show: (n) => (n <= 500 ? "GO\n" : "WAIT\n"),
  },
  "ticket-machine": {
    min: 0,
    max: 120,
    show: (n) => String(n < 6 ? 0 : n < 18 ? 5 : 10) + "\n",
  },
  countdown: {
    min: 1,
    max: 20,
    show: (n) =>
      Array.from({ length: n }, (_, i) => n - i).join("\n") + "\nLift off!\n",
  },
  "step-counter": {
    min: 0,
    max: 1000,
    show: (n) => String((n * (n + 1)) / 2) + "\n",
  },
  "digit-counter": {
    min: 0,
    max: 1000000000,
    show: (n) => String(n).length + "\n",
  },
};
export const visibleSpace = (text: string) =>
  text.replaceAll(" ", "·").replaceAll("\t", "⇥").replaceAll("\n", "↵\n");
