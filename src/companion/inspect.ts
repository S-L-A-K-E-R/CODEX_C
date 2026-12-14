import { diagnosticLines } from "../runtime/diagnostics.ts";
import { cppLanguage } from "@codemirror/lang-cpp";

export type Finding = {
  topic:
    | "assignment"
    | "bounds"
    | "division"
    | "emptyLoop"
    | "index"
    | "pointerValue"
    | "readAddress"
    | "zeroDivisor"
    | "discardedTest"
    | "loopDirection"
    | "contradiction"
    | "terminator"
    | "format"
    | "uninitialized"
    | "missingReturn"
    | "warning"
    | "compiler";
  line: number;
  diagnostic?: string;
};

type Node = ReturnType<typeof cppLanguage.parser.parse>["topNode"];
type Binding = "pointer" | "scalar" | "other" | { bound: string };
const limit = 6;
const opensScope = (name: string) =>
  [
    "FunctionDefinition",
    "CompoundStatement",
    "ForStatement",
    "FieldDeclarationList",
  ].includes(name);

// Restrict the check to literal integers. Zero is a valid null pointer constant.
function nonzeroInteger(value: string) {
  const match = value.match(/^[+-]?\s*(0[xX][\da-fA-F]+|\d+)[uUlL]*$/);
  return !!match && Number(match[1]) !== 0;
}

function warningTopic(message: string): Finding["topic"] {
  if (/integer to pointer conversion|makes pointer from integer/i.test(message))
    return "pointerValue";
  if (/format specifies|format string|format argument/.test(message))
    return "format";
  if (/uninitialized/.test(message)) return "uninitialized";
  if (/non-void function.*return|control reaches end/.test(message))
    return "missingReturn";
  return "warning";
}

// These are teaching prompts, never grades. Parse real syntax nodes so examples
// in strings and comments cannot trigger a check. Only track simple C bindings.
export function inspect(
  source: string,
  filename: string,
  diagnostics = "",
): Finding[] {
  if (!/\.[ch]$/i.test(filename)) return [];
  const starts = [0];
  for (let i = 0; i < source.length; i++)
    if (source[i] === "\n") starts.push(i + 1);
  const compiler = diagnosticLines(diagnostics, filename, starts.length);
  const findings: Finding[] = [];
  function add(f: Finding) {
    if (
      findings.length < limit &&
      !findings.some((x) => x.line === f.line && x.topic === f.topic)
    )
      findings.push(f);
  }

  const scopes = [new Map<string, Binding>()];
  function lookup(id: string) {
    for (let i = scopes.length - 1; i >= 0; i--) {
      const binding = scopes[i].get(id);
      if (binding !== undefined) return binding;
    }
  }
  const text = (node: Node) => source.slice(node.from, node.to);
  function declare(node: Node) {
    // A prototype's parameter names do not belong to the surrounding scope.
    if (
      node.name === "ParameterDeclaration" &&
      node.parent?.parent?.parent?.name !== "FunctionDefinition"
    )
      return;
    const scope = scopes.at(-1)!;
    for (let child = node.firstChild; child; child = child.nextSibling) {
      const decl = child.name === "InitDeclarator" ? child.firstChild : child;
      if (!decl) continue;
      if (decl.name === "Identifier")
        scope.set(
          text(decl),
          node.getChild("PrimitiveType") ? "scalar" : "other",
        );
      if (decl.name === "PointerDeclarator") {
        let ptr = decl;
        while (ptr.lastChild?.name === "PointerDeclarator") ptr = ptr.lastChild;
        const id = ptr.getChild("Identifier");
        if (id) scope.set(text(id), "pointer");
      }
      if (decl.name === "ArrayDeclarator") {
        const id = decl.getChild("Identifier");
        const size = text(decl).match(/\[\s*(\w+)\s*\]$/);
        if (id) scope.set(text(id), size ? { bound: size[1] } : "other");
      }
    }
  }
  let row = 0;
  cppLanguage.parser.parse(source).iterate({
    enter(cursor) {
      const { name, from, to } = cursor;
      if (findings.length >= limit) return false;
      if (opensScope(name)) scopes.push(new Map());
      while (starts[row + 1] <= from) row++;
      const line = row + 1;
      const flag = (topic: Finding["topic"]) => add({ topic, line });
      if (name === "Declaration" || name === "ParameterDeclaration")
        declare(cursor.node);
      if (name === "AssignmentExpression" || name === "InitDeclarator") {
        const node = cursor.node,
          left = node.firstChild,
          right = node.lastChild;
        if (node.parent?.name === "ConditionClause") flag("assignment");
        // The parser can represent *p = 4 as PointerExpression(AssignmentExpression(p, 4)).
        if (
          left &&
          right &&
          node.parent?.name !== "PointerExpression" &&
          (left.name === "PointerDeclarator" ||
            (left.name === "Identifier" && lookup(text(left)) === "pointer")) &&
          source.slice(left.to, right.from).trim() === "=" &&
          (nonzeroInteger(text(right)) ||
            (right.name === "Identifier" && lookup(text(right)) === "scalar"))
        )
          flag("pointerValue");
      }
      if (name === "CallExpression") {
        const node = cursor.node;
        if (node.firstChild && text(node.firstChild) === "scanf") {
          // Direct scalar arguments cannot be destinations. Arrays and pointers can.
          for (const arg of node
            .getChild("ArgumentList")
            ?.getChildren("Identifier") ?? [])
            if (lookup(text(arg)) === "scalar") flag("readAddress");
        }
      }
      if (name === "SubscriptExpression") {
        const access = source
          .slice(from, to)
          .match(/^(\w+)\s*\[\s*(-?\d+)\s*\]$/);
        if (access) {
          const array = lookup(access[1]);
          if (
            typeof array === "object" &&
            (+access[2] < 0 || +access[2] >= Number(array.bound))
          )
            flag("index");
        }
      }
      if (
        name === "ExpressionStatement" &&
        ["ForStatement", "WhileStatement"].includes(
          cursor.node.parent?.name ?? "",
        ) &&
        source.slice(from, to).trim() === ";"
      )
        flag("emptyLoop");
      if (
        (name === "ExpressionStatement" ||
          name === "Declaration" ||
          name === "ReturnStatement") &&
        cursor.node.lastChild?.type.isError &&
        !source.slice(from, to).trimEnd().endsWith(";")
      )
        flag("terminator");
      if (name !== "BinaryExpression") return;
      const node = cursor.node,
        parent = node.parent,
        value = source.slice(from, to);
      if (parent?.name === "ExpressionStatement" && node.getChild("CompareOp"))
        flag("discardedTest");
      const op = node.getChild("ArithOp");
      if (
        op &&
        ["/", "%"].includes(text(op)) &&
        node.lastChild?.name === "Number" &&
        /^0+[uUlL]*$/.test(text(node.lastChild))
      )
        flag("zeroDivisor");
      else if (
        /^\d+\s*\/\s*\d+$/.test(value) &&
        parent?.parent?.name === "Declaration" &&
        /^(float|double)\b/.test(text(parent.parent))
      )
        flag("division");

      // Two mutually exclusive tests of the same variable cannot both hold.
      const tests = value.match(
        /^(\w+)\s*==\s*(0|[1-9]\d*)\s*&&\s*\1\s*==\s*(0|[1-9]\d*)$/,
      );
      if (tests && tests[2] !== tests[3]) flag("contradiction");
      if (parent?.name !== "ForStatement") return;
      const comparison = value.match(/^(\w+)\s*([<>]=?)\s*(\w+)$/);
      if (!comparison) return;
      const [, variable, operator, bound] = comparison;
      const step = node.nextSibling;
      if (step?.name === "UpdateExpression") {
        const update = text(step).replace(/\s/g, "");
        const backwards = operator[0] === "<" ? "--" : "++";
        if (update === backwards + variable || update === variable + backwards)
          flag("loopDirection");
      }
      if (operator !== "<=") return;
      const body = parent.lastChild;
      // Only flag inclusive bounds when the loop actually indexes the array.
      if (body)
        body.toTree().iterate({
          enter(child) {
            if (child.name !== "SubscriptExpression") return;
            const access = source
              .slice(body.from + child.from, body.from + child.to)
              .match(/^(\w+)\s*\[\s*(\w+)\s*\]$/);
            if (access && access[2] === variable) {
              const array = lookup(access[1]);
              if (typeof array === "object" && array.bound === bound)
                flag("bounds");
            }
          },
        });
    },
    leave(cursor) {
      if (opensScope(cursor.name)) scopes.pop();
    },
  });
  // Prefer confirmed compiler errors, then its warnings, then additional local clues.
  const combined: Finding[] = [];
  for (const severity of ["error", "warning"] as const) {
    for (const d of compiler.filter((entry) => entry.severity === severity)) {
      let topic =
        severity === "error" ? ("compiler" as const) : warningTopic(d.message);
      if (severity === "warning") {
        // Drafts and four verified course solutions intentionally have spare locals.
        // Leave these underlined in the editor without interrupting the student.
        if (/^unused (variable|parameter) '/.test(d.message)) continue;
        if (
          topic === "format" &&
          /argument has type '.*'/.test(d.message) &&
          findings.some((f) => f.line === d.line && f.topic === "readAddress")
        )
          topic = "readAddress";
      }
      if (
        !combined.some((f) => f.line === d.line && f.diagnostic === d.message)
      )
        combined.push({ line: d.line, topic, diagnostic: d.message });
    }
  }
  for (const local of findings)
    if (
      !combined.some(
        (f) =>
          f.line === local.line &&
          (f.topic === local.topic || f.topic === "compiler"),
      )
    )
      combined.push(local);
  return combined.slice(0, limit);
}
