// Two small helpers for turning the record into sentences. Plain TypeScript with no imports,
// so the components and the Markdown exports share them and node can run them in a test.

/** Fill the {placeholders} in a line of copy. */
export const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""));

const COUNT = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
/** A small number as a word: "three runs". */
export const count = (n: number) => COUNT[n] ?? String(n);
