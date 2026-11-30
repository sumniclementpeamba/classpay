export function formatGHS(amount: string | number): string {
  const n = typeof amount === "string" ? parseFloat(amount) : amount;
  if (isNaN(n)) return "GHS 0.00";
  return `GHS ${n.toFixed(2)}`;
}