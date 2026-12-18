import type { Bill, BillLineItem, BillTotals } from '../types/pos';

/**
 * Derives a 3-letter uppercase invoice prefix from a corporate office name.
 * Strips whitespace/punctuation and takes the first 3 alphanumeric characters.
 */
export function deriveOfficePrefix(officeName: string): string {
  const cleaned = officeName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  if (!cleaned) return 'OFC';
  return cleaned.slice(0, 3).padEnd(3, 'X');
}

/**
 * Formats an invoice number as <PREFIX>-<MM>-<YY>-<NN>
 * Example: TCS-12-26-02
 */
export function formatInvoiceNumber(
  prefix: string,
  month: number,
  year: number,
  sequenceCount: number
): string {
  const cleanPrefix = deriveOfficePrefix(prefix);
  const mm = String(Math.max(1, Math.min(12, month))).padStart(2, '0');
  const yy = String(year % 100).padStart(2, '0');
  const nn = String(Math.max(1, sequenceCount)).padStart(2, '0');
  return `${cleanPrefix}-${mm}-${yy}-${nn}`;
}

/**
 * Returns the next available sequence count for a given office/prefix + month + year.
 */
export function getNextSequenceCount(
  bills: Bill[],
  officeId: string,
  prefix: string,
  month: number,
  year: number,
  excludeBillId?: string
): number {
  const cleanPrefix = deriveOfficePrefix(prefix);
  const matching = bills.filter(
    (b) =>
      b.id !== excludeBillId &&
      (b.officeId === officeId || b.officePrefix.toUpperCase() === cleanPrefix) &&
      b.billMonth === month &&
      b.billYear === year
  );
  if (matching.length === 0) return 1;
  const maxSeq = Math.max(...matching.map((b) => b.sequenceCount || 0));
  return maxSeq + 1;
}

/**
 * Computes line-item totals, tax, manual total override, and remaining dues.
 */
export function calculateBillTotals(bill: {
  items: BillLineItem[];
  deliveryCharge: number;
  discountAmount: number;
  taxPercent: number;
  manualTotalOverride: number | null;
  amountPaid: number;
}): BillTotals {
  const totalTiffinCount = bill.items.reduce(
    (sum, item) => sum + Math.max(0, Number(item.quantity) || 0),
    0
  );
  const subtotal = bill.items.reduce(
    (sum, item) =>
      sum +
      Math.max(0, Number(item.quantity) || 0) *
        Math.max(0, Number(item.unitPrice) || 0),
    0
  );

  const delivery = Math.max(0, Number(bill.deliveryCharge) || 0);
  const discount = Math.max(0, Number(bill.discountAmount) || 0);
  const taxableBase = Math.max(0, subtotal + delivery - discount);
  const taxRate = Math.max(0, Number(bill.taxPercent) || 0);
  const taxAmount = Math.round((taxableBase * taxRate) / 100);
  const computedTotal = Math.max(0, taxableBase + taxAmount);

  const isOverridden =
    bill.manualTotalOverride !== null &&
    bill.manualTotalOverride !== undefined &&
    !Number.isNaN(Number(bill.manualTotalOverride));

  const finalTotal = isOverridden
    ? Math.max(0, Number(bill.manualTotalOverride))
    : computedTotal;

  const paid = Math.max(0, Number(bill.amountPaid) || 0);
  const balanceDue = Math.max(0, finalTotal - paid);

  return {
    totalTiffinCount,
    subtotal,
    taxAmount,
    computedTotal,
    finalTotal,
    balanceDue,
    isOverridden,
  };
}

export function formatCurrency(amount: number, symbol = '₹'): string {
  const rounded = Math.round((Number(amount) || 0) * 100) / 100;
  return `${symbol}${rounded.toLocaleString('en-IN', {
    minimumFractionDigits: rounded % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const date = new Date(isoDate + 'T00:00:00');
  if (Number.isNaN(date.getTime())) return isoDate;
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

export function getMonthName(month: number): string {
  const names = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return names[(month - 1 + 12) % 12] || 'Dec';
}
