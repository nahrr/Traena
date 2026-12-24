/** Three to six round axis values that cover the data. */
export function niceTicks(values: number[]): number[] {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const rough = Math.max((max - min) / 4, 1);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((factor) => factor * magnitude).find((candidate) => candidate >= rough) ?? rough;

  const start = Math.max(0, Math.floor(min / step) - (min === max ? 1 : 0)) * step;
  const end = Math.max(Math.ceil(max / step) + (min === max ? 1 : 0), start / step + 1) * step;
  return Array.from({ length: Math.round((end - start) / step) + 1 }, (_, index) => start + index * step);
}
