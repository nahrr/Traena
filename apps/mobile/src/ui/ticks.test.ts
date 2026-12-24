import { expect, it } from 'vitest';

import { niceTicks } from './ticks';

it.each([
  [[60, 100], [60, 70, 80, 90, 100]],
  [[62.5, 67.5], [62, 64, 66, 68]],
  [[80], [79, 80, 81]],
  [[0], [0, 1]],
])('covers %j with round values', (values, expected) => {
  expect(niceTicks(values)).toEqual(expected);
});
