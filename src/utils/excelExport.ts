import * as XLSX from 'xlsx';
import type {
  Bill,
  BusinessSettings,
  CorporateOffice,
  PaymentTransaction,
} from '../types/pos';
import {
  calculateBillTotals,
  formatDisplayDate,
  getLocalTodayIso,
  numberToIndianWords,
} from './invoice';

function autoFitColumns(
  ws: XLSX.WorkSheet,
  aoaRows: (string | number | null | undefined)[][],
  maxColWidth = 44
): void {
  if (aoaRows.length === 0) return;
  const colCount = Math.max(...aoaRows.map((r) => r.length));
  const widths: XLSX.ColInfo[] = [];

  for (let c = 0; c < colCount; c++) {
    let maxLen = 10;
    for (const row of aoaRows) {
      const val = row[c];
      if (val !== null && val !== undefined) {
        const len = String(val).length + 3;
        if (len > maxLen) maxLen = len;
      }
    }
    widths.push({ wch: Math.min(maxLen, maxColWidth) });
  }
  ws['!cols'] = widths;
}

function appendSheetFromAoa(
  wb: XLSX.WorkBook,
  sheetName: string,
  aoaRows: (string | number | null | undefined)[][]
): void {
  const ws = XLSX.utils.aoa_to_sheet(aoaRows);
  autoFitColumns(ws, aoaRows);
  // Excel sheet names max 31 chars, cannot contain []:*?/\
  const safeName = sheetName.replace(/[\[\]:*?/\\]/g, '').slice(0, 31) || 'Sheet';
  XLSX.utils.book_append_sheet(wb, ws, safeName);
}

const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  sent: 'Sent / Due',
  partial: 'Part Paid',
  paid: 'Paid',
  overdue: 'Overdue',
};

export function exportBillsReportExcel(params: {
  bills: Bill[];
  offices: CorporateOffice[];
  settings: BusinessSettings;
  fileNamePrefix?: string;
}): void {
  const { bills, offices, fileNamePrefix = 'Cafe-1B-Bills-Report' } = params;
  const officeMap = new Map(offices.map((o) => [o.id, o]));
  const wb = XLSX.utils.book_new();

  // Sheet 1: Bills Summary
  const billsHeader = [
    'Invoice No',
    'Company Name',
    'Group',
    'Branch',
    'Period From',
    'Period To',
    'Issue Date',
    'Due Date',
    'Total Lunches',
    'Subtotal',
    'Delivery',
    'Discount',
    'Tax (%)',
    'Final Total',
    'Amount Paid',
    'Balance Due',
    'Status',
    'Notes',
  ];

  let grandTiffins = 0;
  let grandSubtotal = 0;
  let grandTotal = 0;
  let grandPaid = 0;
  let grandDue = 0;

  const billRows = bills.map((bill) => {
    const off = officeMap.get(bill.officeId);
    const t = calculateBillTotals(bill);
    grandTiffins += t.totalTiffinCount;
    grandSubtotal += t.subtotal;
    grandTotal += t.finalTotal;
    grandPaid += bill.amountPaid;
    grandDue += t.balanceDue;

    return [
      bill.invoiceNumber,
      bill.companyNameSnapshot || off?.companyName || bill.officeNameSnapshot,
      bill.groupNameSnapshot || off?.groupName || '',
      bill.officeNameSnapshot,
      formatDisplayDate(bill.periodStart),
      formatDisplayDate(bill.periodEnd),
      formatDisplayDate(bill.issueDate),
      formatDisplayDate(bill.dueDate),
      t.totalTiffinCount,
      t.subtotal,
      bill.deliveryCharge,
      bill.discountAmount,
      bill.taxPercent,
      t.finalTotal,
      bill.amountPaid,
      t.balanceDue,
      STATUS_LABEL[bill.status] || bill.status,
      bill.notes,
    ];
  });

  const billsAoa = [
    billsHeader,
    ...billRows,
    [
      'TOTAL',
      '',
      '',
      `${bills.length} bill(s)`,
      '',
      '',
      '',
      '',
      grandTiffins,
      grandSubtotal,
      '',
      '',
      '',
      grandTotal,
      grandPaid,
      grandDue,
      '',
      '',
    ],
  ];
  appendSheetFromAoa(wb, 'Bills Summary', billsAoa);

  // Sheet 2: Date-Wise Deliveries (Itemized)
  const itemHeader = [
    'Invoice No',
    'Group',
    'Branch',
    'Delivery Date',
    'Meal / Option',
    'Count (Qty)',
    'Unit Price',
    'Line Amount',
    'Bill Status',
  ];

  const itemRows: (string | number)[][] = [];
  for (const bill of bills) {
    const off = officeMap.get(bill.officeId);
    const sortedItems = [...bill.items]
      .filter((i) => i.quantity > 0)
      .sort((a, b) =>
        (a.deliveryDate || '').localeCompare(b.deliveryDate || '')
      );
    for (const item of sortedItems) {
      itemRows.push([
        bill.invoiceNumber,
        bill.groupNameSnapshot || off?.groupName || '',
        bill.officeNameSnapshot,
        item.deliveryDate ? formatDisplayDate(item.deliveryDate) : 'Consolidated',
        item.label,
        item.quantity,
        item.unitPrice,
        item.quantity * item.unitPrice,
        STATUS_LABEL[bill.status] || bill.status,
      ]);
    }
  }
  appendSheetFromAoa(wb, 'Date-Wise Deliveries', [itemHeader, ...itemRows]);

  // Sheet 3: Branch Dues Summary
  const branchHeader = [
    'Group',
    'Company Name',
    'Branch',
    'Food Rate',
    'Bills Count',
    'Total Lunches',
    'Total Billed',
    'Total Paid',
    'Balance Due',
  ];

  const branchIdsInReport = new Set(bills.map((b) => b.officeId));
  const relevantOffices =
    offices.length > 0
      ? offices.filter((o) => branchIdsInReport.has(o.id) || bills.length === 0)
      : [];
  const officesToSummarize =
    relevantOffices.length > 0 ? relevantOffices : offices;

  let brTiffins = 0;
  let brBilled = 0;
  let brPaid = 0;
  let brDue = 0;

  const branchRows = officesToSummarize.map((off) => {
    const offBills = bills.filter((b) => b.officeId === off.id);
    const agg = offBills.reduce(
      (acc, b) => {
        const t = calculateBillTotals(b);
        acc.tiffins += t.totalTiffinCount;
        acc.billed += t.finalTotal;
        acc.paid += b.amountPaid;
        acc.due += t.balanceDue;
        return acc;
      },
      { tiffins: 0, billed: 0, paid: 0, due: 0 }
    );
    brTiffins += agg.tiffins;
    brBilled += agg.billed;
    brPaid += agg.paid;
    brDue += agg.due;

    return [
      off.groupName || '',
      off.companyName || off.name,
      off.name,
      off.foodPrice,
      offBills.length,
      agg.tiffins,
      agg.billed,
      agg.paid,
      agg.due,
    ];
  });

  appendSheetFromAoa(wb, 'Branch Dues Summary', [
    branchHeader,
    ...branchRows,
    ['TOTAL', '', `${branchRows.length} branch(es)`, '', '', brTiffins, brBilled, brPaid, brDue],
  ]);

  XLSX.writeFile(wb, `${fileNamePrefix}-${getLocalTodayIso()}.xlsx`);
}

export function exportBranchesExcel(params: {
  offices: CorporateOffice[];
  bills: Bill[];
  fileNamePrefix?: string;
}): void {
  const { offices, bills, fileNamePrefix = 'Cafe-1B-Branches' } = params;
  const wb = XLSX.utils.book_new();

  const header = [
    'SL NO',
    'Group',
    'Company Name',
    'Branch Name',
    'Prefix',
    'Food Price',
    'Address',
    'Contact Person',
    'Phone',
    'Email',
    'Bills Count',
    'Total Lunches',
    'Total Billed',
    'Total Paid',
    'Pending Dues',
  ];

  let sumBilled = 0;
  let sumPaid = 0;
  let sumDue = 0;
  let sumTiffins = 0;

  const rows = offices.map((off, idx) => {
    const offBills = bills.filter((b) => b.officeId === off.id);
    const agg = offBills.reduce(
      (acc, b) => {
        const t = calculateBillTotals(b);
        acc.tiffins += t.totalTiffinCount;
        acc.billed += t.finalTotal;
        acc.paid += b.amountPaid;
        acc.due += t.balanceDue;
        return acc;
      },
      { tiffins: 0, billed: 0, paid: 0, due: 0 }
    );
    sumTiffins += agg.tiffins;
    sumBilled += agg.billed;
    sumPaid += agg.paid;
    sumDue += agg.due;

    return [
      idx + 1,
      off.groupName || '',
      off.companyName || off.name,
      off.name,
      off.prefix,
      off.foodPrice,
      off.address,
      off.contactPerson,
      off.phone,
      off.email,
      offBills.length,
      agg.tiffins,
      agg.billed,
      agg.paid,
      agg.due,
    ];
  });

  appendSheetFromAoa(wb, 'Corporate Branches', [
    header,
    ...rows,
    ['', 'TOTAL', '', `${offices.length} branches`, '', '', '', '', '', '', '', sumTiffins, sumBilled, sumPaid, sumDue],
  ]);

  XLSX.writeFile(wb, `${fileNamePrefix}-${getLocalTodayIso()}.xlsx`);
}

export function exportSingleInvoiceExcel(params: {
  bill: Bill;
  office: CorporateOffice | undefined;
  settings: BusinessSettings;
}): void {
  const { bill, office, settings } = params;
  const t = calculateBillTotals(bill);
  const wb = XLSX.utils.book_new();

  const sortedItems = [...bill.items]
    .filter((i) => i.quantity > 0)
    .sort((a, b) =>
      (a.deliveryDate || '').localeCompare(b.deliveryDate || '')
    );

  const aoa: (string | number | null | undefined)[][] = [
    [settings.businessName, '', '', 'INVOICE NO:', bill.invoiceNumber],
    [settings.address, '', '', 'ISSUE DATE:', formatDisplayDate(bill.issueDate)],
    [settings.phone, '', '', 'DUE DATE:', formatDisplayDate(bill.dueDate)],
    [
      `PAN NO: ${settings.pan || ''} | GSTIN: ${settings.gstin || 'NOT APPLICABLE'}`,
      '',
      '',
      'PERIOD:',
      `${formatDisplayDate(bill.periodStart)} to ${formatDisplayDate(bill.periodEnd)}`,
    ],
    [],
    [
      "PARTY'S NAME:",
      office?.companyName || bill.companyNameSnapshot || bill.officeNameSnapshot,
    ],
    [
      'BRANCH:',
      `${office?.name || bill.officeNameSnapshot}${
        office?.groupName || bill.groupNameSnapshot
          ? ` (${office?.groupName || bill.groupNameSnapshot})`
          : ''
      }`,
    ],
    ['ADDRESS:', office?.address || ''],
    [],
    ['SL NO', 'DATE', 'LUNCH / MEAL OPTION', 'COUNT (QTY)', 'RATE', 'AMOUNT'],
    ...sortedItems.map((item, idx) => [
      idx + 1,
      item.deliveryDate ? formatDisplayDate(item.deliveryDate) : '—',
      item.label,
      item.quantity,
      item.unitPrice,
      item.quantity * item.unitPrice,
    ]),
    [],
    ['', '', '', 'Total Lunches:', t.totalTiffinCount, ''],
    ['', '', '', '', 'Items Subtotal:', t.subtotal],
    ...(bill.deliveryCharge > 0
      ? [['', '', '', '', 'Delivery Charge:', bill.deliveryCharge]]
      : []),
    ...(bill.discountAmount > 0
      ? [['', '', '', '', 'Discount:', -bill.discountAmount]]
      : []),
    ...(bill.taxPercent > 0
      ? [['', '', '', '', `Tax (${bill.taxPercent}%):`, t.taxAmount]]
      : []),
    ['', '', '', '', 'Grand Total:', t.finalTotal],
    ['', '', '', '', 'Amount Paid:', bill.amountPaid],
    ['', '', '', '', 'Net Balance Due:', t.balanceDue],
    [],
    ['Amount In Words:', numberToIndianWords(t.finalTotal)],
    ['UPI ID:', settings.upiId || ''],
    ['Notes:', bill.notes || settings.invoiceFooterNote],
  ];

  appendSheetFromAoa(wb, bill.invoiceNumber, aoa);
  XLSX.writeFile(wb, `${bill.invoiceNumber}.xlsx`);
}

const TX_TYPE_LABEL: Record<string, string> = {
  part: 'Part Payment',
  full: 'Full Settlement',
  advance: 'Advance',
  adjustment: 'Adjustment',
};

export function exportTransactionsExcel(params: {
  transactions: PaymentTransaction[];
  fileNamePrefix?: string;
}): void {
  const { transactions, fileNamePrefix = 'Cafe-1B-Transactions' } = params;
  const wb = XLSX.utils.book_new();

  const header = [
    'SL NO',
    'Payment Date',
    'Invoice No',
    'Group',
    'Branch',
    'Payment Type',
    'Payment Mode',
    'Reference / UTR',
    'Amount Received',
    'Notes',
  ];

  let totalReceived = 0;
  const modeTotals = new Map<string, { count: number; amount: number }>();

  const rows = transactions.map((tx, idx) => {
    totalReceived += tx.amount;
    const prev = modeTotals.get(tx.paymentMode) || { count: 0, amount: 0 };
    modeTotals.set(tx.paymentMode, {
      count: prev.count + 1,
      amount: prev.amount + tx.amount,
    });

    return [
      idx + 1,
      formatDisplayDate(tx.paymentDate),
      tx.invoiceNumber,
      tx.groupName,
      tx.officeName,
      TX_TYPE_LABEL[tx.paymentType] || tx.paymentType,
      tx.paymentMode,
      tx.referenceNo,
      tx.amount,
      tx.notes,
    ];
  });

  appendSheetFromAoa(wb, 'Transactions', [
    header,
    ...rows,
    [
      '',
      'TOTAL',
      `${transactions.length} payment(s)`,
      '',
      '',
      '',
      '',
      '',
      totalReceived,
      '',
    ],
  ]);

  const modeRows = Array.from(modeTotals.entries()).map(([mode, stats]) => [
    mode,
    stats.count,
    stats.amount,
  ]);
  appendSheetFromAoa(wb, 'Mode Summary', [
    ['Payment Mode', 'Transactions Count', 'Total Received'],
    ...modeRows,
    ['TOTAL', transactions.length, totalReceived],
  ]);

  XLSX.writeFile(wb, `${fileNamePrefix}-${getLocalTodayIso()}.xlsx`);
}

export function exportCombinedDueExcel(params: {
  bills: Bill[];
  offices: CorporateOffice[];
  settings: BusinessSettings;
  statementRef: string;
  applyTds?: boolean;
}): void {
  const { bills, offices, settings, statementRef, applyTds = true } = params;
  const officeMap = new Map(offices.map((o) => [o.id, o]));
  const wb = XLSX.utils.book_new();

  let totalLunches = 0;
  let totalBilled = 0;
  let tdsBase = 0;
  let totalPaid = 0;
  let totalDue = 0;

  const billRows = bills.map((bill, idx) => {
    const t = calculateBillTotals(bill);
    totalLunches += t.totalTiffinCount;
    totalBilled += t.finalTotal;
    tdsBase += Math.max(0, t.finalTotal - t.taxAmount);
    totalPaid += bill.amountPaid;
    totalDue += t.balanceDue;

    return [
      idx + 1,
      bill.invoiceNumber,
      bill.officeNameSnapshot,
      `${formatDisplayDate(bill.periodStart)} to ${formatDisplayDate(bill.periodEnd)}`,
      formatDisplayDate(bill.dueDate),
      t.totalTiffinCount,
      t.finalTotal,
      bill.amountPaid,
      t.balanceDue,
      STATUS_LABEL[bill.status] || bill.status,
    ];
  });

  const tdsAmount = applyTds ? Math.round(tdsBase * 0.01) : 0;
  const netDueAfterTds = Math.max(0, totalDue - tdsAmount);

  const uniqueOffices = Array.from(new Set(bills.map((b) => b.officeId)));
  const singleOffice =
    uniqueOffices.length === 1 ? officeMap.get(uniqueOffices[0]) : undefined;

  const summaryAoa: (string | number | null | undefined)[][] = [
    [settings.businessName, '', '', '', 'CONSOLIDATED DUE REF:', statementRef],
    [settings.address, '', '', '', 'STATEMENT DATE:', formatDisplayDate(getLocalTodayIso())],
    [settings.phone, '', '', '', 'BILLS INCLUDED:', bills.length],
    [],
    [
      "PARTY'S NAME:",
      singleOffice?.companyName ||
        bills[0]?.companyNameSnapshot ||
        'Corporate Client',
    ],
    [
      'BRANCH:',
      singleOffice
        ? `${singleOffice.name}${singleOffice.groupName ? ` (${singleOffice.groupName})` : ''}`
        : Array.from(new Set(bills.map((b) => b.officeNameSnapshot))).join(', '),
    ],
    ['ADDRESS:', singleOffice?.address || ''],
    [],
    [
      'SL NO',
      'INVOICE NO',
      'BRANCH',
      'DELIVERY PERIOD',
      'DUE DATE',
      'LUNCHES',
      'BILL TOTAL',
      'PAID',
      'BALANCE DUE',
      'STATUS',
    ],
    ...billRows,
    [
      '',
      'TOTAL',
      `${bills.length} bill(s)`,
      '',
      '',
      totalLunches,
      totalBilled,
      totalPaid,
      totalDue,
      '',
    ],
    ...(applyTds
      ? [
          ['', '', '', '', '', '', '', 'Less: 1% TDS', -tdsAmount, ''],
          [
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            'Net Balance Due (After 1% TDS)',
            netDueAfterTds,
            '',
          ],
        ]
      : []),
    [],
    ['Total Due In Words:', numberToIndianWords(netDueAfterTds)],
    ['UPI ID:', settings.upiId || ''],
  ];

  appendSheetFromAoa(wb, 'Combined Due Bill', summaryAoa);

  // Sheet 2: Itemized Date Breakdown across all included bills
  const itemRows: (string | number)[][] = [];
  for (const bill of bills) {
    const sorted = [...bill.items]
      .filter((i) => i.quantity > 0)
      .sort((a, b) =>
        (a.deliveryDate || '').localeCompare(b.deliveryDate || '')
      );
    for (const item of sorted) {
      itemRows.push([
        bill.invoiceNumber,
        bill.officeNameSnapshot,
        item.deliveryDate ? formatDisplayDate(item.deliveryDate) : '—',
        item.label,
        item.quantity,
        item.unitPrice,
        item.quantity * item.unitPrice,
      ]);
    }
  }
  appendSheetFromAoa(wb, 'Itemized Deliveries', [
    [
      'Invoice No',
      'Branch',
      'Date',
      'Lunch / Meal Option',
      'Count (Qty)',
      'Rate',
      'Amount',
    ],
    ...itemRows,
  ]);

  XLSX.writeFile(wb, `${statementRef}-${getLocalTodayIso()}.xlsx`);
}
