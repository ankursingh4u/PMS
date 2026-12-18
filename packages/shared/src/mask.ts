/** Masks a sensitive ID number to its last 4 characters (e.g. Aadhaar, passport). */
export function maskId(value: string | null | undefined): string | null {
  if (!value) return null;
  if (value.length <= 4) return "•".repeat(value.length);
  return "•".repeat(value.length - 4) + value.slice(-4);
}
