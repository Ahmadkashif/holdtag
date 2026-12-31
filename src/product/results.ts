/** Measured with tests/eval/score.ts. Each round was scored once, with the reader frozen beforehand. */
export const tests = {
  free: { policies: 27, ours: { right: 17, blank: 6, wrong: 4 }, simple: { right: 13, blank: 3, wrong: 11 } },
  rounds: [
    { name: "First round", policies: 13, right: 8, wrong: 2, table: 7, lines: [18, 25], extra: 2, days: 12, simple: [6, 6] },
    { name: "Second round", policies: 8, right: 5, wrong: 1, table: 5, lines: [8, 13], extra: 1, days: 8, simple: [6, 2] },
    { name: "Third round, the reader we ship", policies: 6, right: 4, wrong: 1, table: 3, lines: [17, 22], extra: 1, days: 5, simple: [1, 3] },
  ],
} as const;
