// Clang prints a byte-based column and may prefix local headers with "./".
export function diagnosticLines(text: string, filename: string, rows: number) {
  const result = [];
  const seen = new Set<string>();
  for (const raw of text.split("\n")) {
    const m =
      /^(?:\/|\.\/)*([^:]+):(\d+):(\d+):\s+(warning|(?:fatal )?error):\s*(.+)$/.exec(
        raw,
      );
    if (!m || m[1] !== filename) continue;
    const line = Number(m[2]),
      column = Number(m[3]);
    if (line < 1 || line > rows || column < 1) continue;
    const key = [line, column, m[4], m[5]].join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      line,
      column,
      severity: m[4] === "warning" ? ("warning" as const) : ("error" as const),
      message: m[5],
    });
  }
  return result;
}

export function editorColumn(line: string, byteColumn: number) {
  let bytes = 0,
    offset = 0;
  for (const char of line) {
    const point = char.codePointAt(0)!;
    const size = point < 0x80 ? 1 : point < 0x800 ? 2 : point < 0x10000 ? 3 : 4;
    if (bytes + size > byteColumn - 1) break;
    bytes += size;
    offset += char.length;
  }
  return offset;
}
