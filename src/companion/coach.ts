import {
  comparisonLines,
  type CheckResult,
  type OutputComparison,
} from "../runtime/types.ts";
import type { Finding } from "./inspect.ts";

type Pair = [string, string];
export const topics = {
  compiler: [
    "Start with the first compiler error. Which token comes just before the marked location?",
    "Commence par la première erreur du compilateur. Quel symbole précède la position indiquée ?",
  ],
  pointerValue: [
    "This assignment puts an integer into a pointer. What address would it hold afterwards? Did you mean to change the address or the value stored there?",
    "Cette affectation place un entier dans un pointeur. Quelle adresse contiendrait-il ensuite ? Veux-tu modifier l’adresse ou la valeur qui s’y trouve ?",
  ],
  readAddress: [
    "scanf needs a destination for each conversion. Are you passing a variable’s value or the address where it should write?",
    "scanf a besoin d’une destination par conversion. Transmets-tu la valeur de la variable ou l’adresse où écrire ?",
  ],
  zeroDivisor: [
    "The divisor is zero. Which inputs or changes would make this division or remainder valid?",
    "Le diviseur vaut zéro. Dans quelles conditions cette division ou ce reste serait-il défini ?",
  ],
  discardedTest: [
    "The result of this comparison is discarded. Were you trying to test a condition or update a variable?",
    "Le résultat de cette comparaison est ignoré. Veux-tu tester une condition ou modifier une variable ?",
  ],
  loopDirection: [
    "Trace two updates of the counter. Is it moving towards the stopping condition or away from it?",
    "Déroule deux mises à jour du compteur. Se rapproche-t-il de la condition d’arrêt ou s’en éloigne-t-il ?",
  ],
  contradiction: [
    "Can the same variable be equal to both numbers at once? Try each value and evaluate the whole condition.",
    "Une variable peut-elle être égale aux deux nombres à la fois ? Essaie chaque valeur et évalue toute la condition.",
  ],
  terminator: [
    "This statement looks unfinished. Check its last token, especially the semicolon and closing brackets.",
    "Cette instruction semble incomplète. Vérifie sa fin, notamment le point-virgule et les parenthèses.",
  ],
  format: [
    "Match each conversion in the format string with the type and position of its argument.",
    "Associe chaque conversion du format au type et à la position de son argument.",
  ],
  uninitialized: [
    "Trace the path to this read. Where does this variable first receive a value on that path?",
    "Suis le chemin jusqu’à cette lecture. Où la variable reçoit-elle sa première valeur sur ce chemin ?",
  ],
  missingReturn: [
    "Follow each branch to the end of the function. What value does the caller receive on each path?",
    "Suis chaque branche jusqu’à la fin de la fonction. Quelle valeur l’appelant reçoit-il sur chaque chemin ?",
  ],
  warning: [
    "Clang flagged this line even though compilation may succeed. Which assumption does it question?",
    "Clang signale cette ligne même si la compilation peut réussir. Quelle hypothèse remet-il en cause ?",
  ],
  assignment: [
    "Does this condition change a value or compare it? Predict the value immediately after the test.",
    "Cette condition modifie-t-elle une valeur ou la compare-t-elle ? Prédis sa valeur juste après le test.",
  ],
  bounds: [
    "Trace the final loop iteration. Is its index still inside the array?",
    "Déroule le dernier tour de boucle. L’indice est-il encore dans le tableau ?",
  ],
  index: [
    "How many cells were declared? Number them starting at zero and check this access.",
    "Combien de cases sont déclarées ? Numérote-les depuis zéro et vérifie cet accès.",
  ],
  emptyLoop: [
    "Where does this loop body end? Look for a semicolon immediately after the condition.",
    "Où se termine le corps de la boucle ? Cherche un point-virgule juste après la condition.",
  ],
  division: [
    "What types are the two operands before the result is stored? At which step could the fractional part disappear?",
    "Quels sont les types des deux opérandes avant le stockage du résultat ? À quelle étape la partie décimale peut-elle disparaître ?",
  ],
  output: [
    "Compare the first differing output line. Look at punctuation, capitalization, tabs and spaces before changing the algorithm.",
    "Compare la première ligne différente. Vérifie ponctuation, majuscules, tabulations et espaces avant de changer l’algorithme.",
  ],
  input: [
    "For each conversion, identify its destination and type. How many assignments did the read actually make?",
    "Pour chaque conversion, repère la destination et son type. Combien d’affectations la lecture a-t-elle réalisées ?",
  ],
  loop: [
    "Write down the initial counter, the first failed condition and the update. Can the update always reach a stopping point?",
    "Note la valeur initiale, le premier test faux et la mise à jour. Permet-elle toujours d’atteindre un arrêt ?",
  ],
  accumulator: [
    "What should your running total contain after exactly one value? Check whether it resets inside the loop.",
    "Que doit contenir le cumul après une seule valeur ? Vérifie s’il est réinitialisé dans la boucle.",
  ],
  branch: [
    "Pick a value exactly on the boundary. Which branch runs first, and could another branch also run?",
    "Choisis une valeur exactement sur la limite. Quelle branche passe en premier ? Une autre peut-elle aussi s’exécuter ?",
  ],
  pointer: [
    "Name the object that owns this memory. Is it still alive, and are you changing the address or its contents?",
    "Quel objet possède cette mémoire ? Existe-t-il encore ? Modifies-tu l’adresse ou le contenu ?",
  ],
  recursion: [
    "Which input stops immediately? Show why every recursive call moves closer to it.",
    "Quelle entrée arrête immédiatement la fonction ? Montre que chaque appel s’en rapproche.",
  ],
  trace: [
    "No definite error identified. Trace the smallest example by hand. Which variable first differs from your prediction?",
    "Aucune erreur certaine repérée. Déroule le plus petit exemple à la main. Quelle variable s’écarte en premier de ta prédiction ?",
  ],
} satisfies Record<string, Pair>;
export type Topic = keyof typeof topics;
export type Intent = "review" | "question" | "hint";
export interface Context {
  source: string;
  question: string;
  brief: string;
  findings: Finding[];
  failedCase?: number;
  caseDetail?: string;
  prior?: Topic;
}
// A failed published example supplies evidence for a valid but incorrect algorithm.
export function caseClue(
  check: CheckResult,
  comparison: OutputComparison | undefined,
  fr: boolean,
) {
  function sample(value: string | undefined, start = 0) {
    if (value === undefined) return fr ? "(ligne absente)" : "(missing line)";
    const excerpt =
      (start ? "…" : "") +
      value.slice(start, start + 80) +
      (value.length > start + 80 ? "…" : "");
    return JSON.stringify(excerpt);
  }
  const input = sample(check.input.replace(/\\r?\\n$/, ""));
  if (check.exitCode !== 0)
    return fr
      ? `Avec l’entrée ${input}, le programme se termine avec le code ${check.exitCode}.`
      : `With input ${input}, the program exits with code ${check.exitCode}.`;
  const expected = comparisonLines(check.expected, comparison);
  const actual = comparisonLines(check.stdout, comparison);
  const count = Math.max(expected.length, actual.length);
  let row = 0;
  while (row < count && expected[row] === actual[row]) row++;
  if (row === count) return "";
  const left = expected[row],
    right = actual[row];
  let column = 0;
  while (left?.[column] !== undefined && left[column] === right?.[column])
    column++;
  const start = column >= 80 ? column - 24 : 0;
  const wanted = sample(left, start),
    got = sample(right, start);
  return fr
    ? `Entrée ${input} · ligne de sortie ${row + 1} : attendu ${wanted}, obtenu ${got}.`
    : `Input ${input} · output line ${row + 1} expected ${wanted}, got ${got}.`;
}

export function localTopic({
  question,
  findings,
  failedCase,
  prior,
}: Context): Topic {
  const cues: [RegExp, Topic][] = [
    [/scanf|input|saisi|lecture|lire/i, "input"],
    [/printf|sortie|output|space|espace|tabulation/i, "output"],
    [/index|indice|array|tableau/i, "bounds"],
    [/pointer|pointeur|malloc|free|adresse/i, "pointer"],
    [/recurs|récurs/i, "recursion"],
    [/somme|cumul|sum|total/i, "accumulator"],
    [/division|divis|decimal|décim/i, "division"],
    [/loop|boucle|while|\bfor\b/i, "loop"],
    [/condition|branch|\bif\b/i, "branch"],
  ];
  return (
    cues.find(([pattern]) => pattern.test(question))?.[1] ??
    findings[0]?.topic ??
    (failedCase ? "output" : (prior ?? "trace"))
  );
}
export function coachText(
  topic: Topic,
  fr: boolean,
  context: Context,
  followUp = false,
) {
  const finding = context.findings.find((f) => f.topic === topic);
  const where = finding
    ? (fr ? "Ligne " : "Line ") + finding.line + " · "
    : context.failedCase
      ? (fr ? "Cas " : "Case ") + context.failedCase + " · "
      : "";
  const question = topics[topic][fr ? 1 : 0];
  if (topic === "output" && context.caseDetail && !followUp)
    return (
      where +
      context.caseDetail +
      (fr
        ? " Déroule cette entrée : quelle valeur change en premier ?"
        : " Trace this input. Which value first differs from your prediction?")
    );
  if (!followUp)
    return (
      where +
      (finding?.diagnostic ? "Clang · " + finding.diagnostic + "\n" : "") +
      question
    );
  const trace: Partial<Record<Topic, Pair>> = {
    pointerValue: [
      "Draw two boxes, one for the pointer and one for the object. Which box changes here? What will the next dereference read?",
      "Dessine deux cases, une pour le pointeur et une pour l’objet. Laquelle change ici ? Que lira le prochain déréférencement ?",
    ],
    bounds: [
      "With three elements, list the three legal indexes. Now write the last value that passes the loop test.",
      "Pour trois éléments, liste les trois indices permis. Écris ensuite la dernière valeur qui passe le test.",
    ],
    input: [
      "Try two values separated by a newline. Does the next read consume the newline or the next value?",
      "Essaie deux valeurs séparées par un retour. La lecture suivante consomme-t-elle le retour ou la valeur ?",
    ],
    assignment: [
      "Try a right-hand value of zero. Would the condition still depend on the old left-hand value?",
      "Essaie zéro à droite. Le test dépend-il encore de l’ancienne valeur à gauche ?",
    ],
    output: [
      "Count characters up to the first mismatch. Does a tab occupy one character or several spaces?",
      "Compte les caractères jusqu’au premier écart. Une tabulation occupe-t-elle un caractère ou plusieurs espaces ?",
    ],
    division: [
      "Predict five divided by two with two integers, then with one real operand. When does rounding happen?",
      "Prédis cinq divisé par deux avec deux entiers puis avec un opérande réel. Quand la précision change-t-elle ?",
    ],
  };
  return (
    where +
    (trace[topic]?.[fr ? 1 : 0] ??
      (fr
        ? "Réduis le cas à une seule étape. Note les valeurs juste avant et juste après."
        : "Reduce the example to a single step. Record the values just before and just after it."))
  );
}
