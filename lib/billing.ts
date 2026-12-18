export function calculateBill(rate: number, checkIn: string, checkOut: string, taxRate: number, discount = 0) {
  const nights = Math.round((Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`)) / 86400000);
  if (!Number.isFinite(nights) || nights <= 0) throw new Error('Check-out must be after check-in.');
  if (rate < 0 || taxRate < 0 || discount < 0) throw new Error('Amounts cannot be negative.');
  const subtotal = Math.round(rate * nights * 100) / 100;
  const taxAmount = Math.round(Math.max(0, subtotal - discount) * taxRate) / 100;
  return { nights, subtotal, discount: Math.min(discount, subtotal), taxAmount, total: Math.max(0, subtotal - discount) + taxAmount };
}
export function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string) { return aStart < bEnd && aEnd > bStart; }
