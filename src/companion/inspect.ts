import { cppLanguage } from "@codemirror/lang-cpp";

export type Finding = {
  topic:
    | "assignment"
    | "bounds"
    | "division"
    | "emptyLoop"
    | "index"
    | "compiler";
  line: number;
};

// Only visit relevant syntax nodes. Text in comments and strings is never
// treated as a condition. These are review suggestions, never grading rules.
export function inspect(
  source: string,
  filename: string,
  diagnostics = "",
): Finding[] {
  const lines = source.split("\n");
  const findings: Finding[] = [];
  for (const raw of diagnostics.split("\n")) {
    const m = raw.match(/^\/?([^:]+):(\d+):\d+: (?:fatal )?error:/);
    if (m?.[1] === filename && +m[2] > 0 && +m[2] <= lines.length) {
      findings.push({ topic: "compiler", line: +m[2] });
      break;
    }
  }
  const lengths = new Map<string, number>();
  const starts = [0];
  for (const line of lines) starts.push(starts.at(-1)! + line.length + 1);
  let row = 0;
  cppLanguage.parser.parse(source).iterate({
    enter(cursor) {
      if (findings.length >= 6) return false;
      const { name, from, to } = cursor;
      while (starts[row + 1] <= from) row++;
      const line = row + 1;
      if (name === "ArrayDeclarator") {
        const m = source.slice(from, to).match(/^(\w+)\s*\[\s*(\d+)\s*\]$/);
        if (m) lengths.set(m[1], Number(m[2]));
      }
      if (name === "SubscriptExpression") {
        const m = source.slice(from, to).match(/^(\w+)\s*\[\s*(\d+)\s*\]$/);
        if (m && lengths.has(m[1]) && +m[2] >= lengths.get(m[1])!)
          findings.push({ topic: "index", line });
      }
      if (
        name === "AssignmentExpression" &&
        cursor.node.parent?.name === "ConditionClause"
      )
        findings.push({ topic: "assignment", line });
      if (
        name === "BinaryExpression" &&
        cursor.node.parent?.name === "ForStatement" &&
        /^\w+\s*<=\s*(\w+|\d+)$/.test(source.slice(from, to))
      ) {
        const [variable, bound] = source
          .slice(from, to)
          .split("<=")
          .map((x) => x.trim());
        const body = cursor.node.parent.lastChild;
        let indexed = false;
        // Match an actual indexed access within this loop, not every inclusive range.
        if (body)
          body.toTree().iterate({
            enter(child) {
              if (child.name !== "SubscriptExpression") return;
              const text = source.slice(
                body.from + child.from,
                body.from + child.to,
              );
              const m = text.match(/^(\w+)\s*\[\s*(\w+)\s*\]$/);
              if (
                m &&
                m[2] === variable &&
                (String(lengths.get(m[1])) === bound ||
                  /^(n|size|length|count)$/i.test(bound))
              )
                indexed = true;
            },
          });
        if (indexed) findings.push({ topic: "bounds", line });
      }
      if (
        name === "ExpressionStatement" &&
        ["ForStatement", "WhileStatement"].includes(
          cursor.node.parent?.name ?? "",
        ) &&
        source.slice(from, to).trim() === ";"
      )
        findings.push({ topic: "emptyLoop", line });
      if (
        name === "BinaryExpression" &&
        /^\d+\s*\/\s*\d+$/.test(source.slice(from, to))
      ) {
        const decl = cursor.node.parent?.parent;
        if (
          decl?.name === "Declaration" &&
          /^(float|double)\b/.test(source.slice(decl.from, decl.to))
        )
          findings.push({ topic: "division", line });
      }
    },
  });
  return findings;
}
