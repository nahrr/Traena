/** Parses what people type at the gym: "62.5", "62,5" or "". Returns null when it is not a usable weight. */
export function parseWeight(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === '') {
    return 0; // Bodyweight
  }
  if (!/^\d{1,4}([.,]\d{1,2})?$/.test(trimmed)) {
    return null;
  }
  const value = Number(trimmed.replace(',', '.'));
  return value <= 1500 ? value : null;
}

export function parseWholeNumber(text: string, min: number, max: number): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,4}$/.test(trimmed)) {
    return null;
  }
  const value = Number(trimmed);
  return value >= min && value <= max ? value : null;
}

export const parseReps = (text: string) => parseWholeNumber(text, 1, 1000);
