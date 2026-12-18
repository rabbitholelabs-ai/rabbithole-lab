// Small numbers as words, for sentences: "three runs", "four review checks".
const COUNT = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
/** A small number as a word; larger numbers stay as figures. */
export const word = (n: number) => COUNT[n] ?? String(n);
