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

export function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalTodayIso(): string {
  return toLocalIsoDate(new Date());
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const date = new Date(isoDate + 'T00:00:00');
  if (Number.isNaN(date.getTime())) return isoDate;
  date.setDate(date.getDate() + days);
  return toLocalIsoDate(date);
}

/**
 * Formats YYYY-MM-DD as DD/MM/YYYY for Indian corporate bills.
 */
export function formatDisplayDate(isoDate?: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/**
 * Generates an array of ISO dates between startIso and endIso (inclusive),
 * optionally skipping Sundays or weekends.
 */
export function generateDateRange(
  startIso: string,
  endIso: string,
  skipMode: 'none' | 'sunday' | 'weekend' = 'sunday'
): string[] {
  const start = new Date(startIso + 'T00:00:00');
  const end = new Date(endIso + 'T00:00:00');
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return [];
  }
  const dates: string[] = [];
  const cursor = new Date(start);
  let guard = 0;
  while (cursor <= end && guard < 62) {
    const day = cursor.getDay(); // 0=Sun, 6=Sat
    const skip =
      (skipMode === 'sunday' && day === 0) ||
      (skipMode === 'weekend' && (day === 0 || day === 6));
    if (!skip) {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, '0');
      const d = String(cursor.getDate()).padStart(2, '0');
      dates.push(`${y}-${m}-${d}`);
    }
    cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }
  return dates;
}

/**
 * Returns the Monday..Friday or Monday..Saturday ISO range for the week of refIso.
 */
export function getWeekDateRange(
  refIso: string,
  daysCount: 5 | 6 = 5,
  weekOffset = 0
): { start: string; end: string } {
  const base = new Date(refIso + 'T00:00:00');
  if (Number.isNaN(base.getTime())) {
    return { start: refIso, end: refIso };
  }
  const day = base.getDay(); // 0=Sun .. 6=Sat
  const diffToMon = day === 0 ? -6 : 1 - day;
  const monday = new Date(base);
  monday.setDate(base.getDate() + diffToMon + weekOffset * 7);
  const end = new Date(monday);
  end.setDate(monday.getDate() + (daysCount - 1));
  const fmt = (dt: Date) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
      dt.getDate()
    ).padStart(2, '0')}`;
  return { start: fmt(monday), end: fmt(end) };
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

/**
 * Converts a non-negative integer/number into Indian numbering words (e.g. "THREE THOUSAND FIVE HUNDRED SEVENTY ONLY").
 */
export function numberToIndianWords(amount: number): string {
  const rounded = Math.round(Math.max(0, Number(amount) || 0));
  if (rounded === 0) return 'ZERO ONLY';

  const ones = [
    '',
    'ONE',
    'TWO',
    'THREE',
    'FOUR',
    'FIVE',
    'SIX',
    'SEVEN',
    'EIGHT',
    'NINE',
    'TEN',
    'ELEVEN',
    'TWELVE',
    'THIRTEEN',
    'FOURTEEN',
    'FIFTEEN',
    'SIXTEEN',
    'SEVENTEEN',
    'EIGHTEEN',
    'NINETEEN',
  ];
  const tens = [
    '',
    '',
    'TWENTY',
    'THIRTY',
    'FORTY',
    'FIFTY',
    'SIXTY',
    'SEVENTY',
    'EIGHTY',
    'NINETY',
  ];

  const twoDigits = (n: number): string => {
    if (n === 0) return '';
    if (n < 20) return ones[n];
    const t = Math.floor(n / 10);
    const o = n % 10;
    return o > 0 ? `${tens[t]} ${ones[o]}` : tens[t];
  };

  const threeDigits = (n: number): string => {
    const h = Math.floor(n / 100);
    const rem = n % 100;
    const parts: string[] = [];
    if (h > 0) parts.push(`${ones[h]} HUNDRED`);
    if (rem > 0) parts.push(twoDigits(rem));
    return parts.join(' ');
  };

  const parts: string[] = [];
  const crore = Math.floor(rounded / 10000000);
  const lakh = Math.floor((rounded % 10000000) / 100000);
  const thousand = Math.floor((rounded % 100000) / 1000);
  const rest = rounded % 1000;

  if (crore > 0) parts.push(`${twoDigits(crore)} CRORE`);
  if (lakh > 0) parts.push(`${twoDigits(lakh)} LAKH`);
  if (thousand > 0) parts.push(`${twoDigits(thousand)} THOUSAND`);
  if (rest > 0) parts.push(threeDigits(rest));

  return `${parts.join(' ')} ONLY`;
}

