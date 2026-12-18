/** "25-26" for Apr 2025-Mar 2026 (Indian financial year starts 1 April). */
export function financialYearLabel(date: Date): string {
  const year = date.getFullYear();
  const startYear = date.getMonth() >= 3 ? year : year - 1; // April = month index 3
  const two = (n: number) => String(n % 100).padStart(2, "0");
  return `${two(startYear)}-${two(startYear + 1)}`;
}
