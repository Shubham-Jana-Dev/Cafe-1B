import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  CopyPlus,
  Eye,
  ImagePlus,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  Bill,
  BillLineItem,
  BillStatus,
  CorporateOffice,
  MealOption,
  OfficeGroup,
} from '../types/pos';
import {
  addDaysToIsoDate,
  calculateBillTotals,
  deriveOfficePrefix,
  formatCurrency,
  formatDisplayDate,
  formatInvoiceNumber,
  generateDateRange,
  getLocalTodayIso,
  getMonthName,
  getNextSequenceCount,
  getWeekDateRange,
} from '../utils/invoice';

interface BillBuilderViewProps {
  groups: OfficeGroup[];
  offices: CorporateOffice[];
  mealOptions: MealOption[];
  existingBills: Bill[];
  editingBill: Bill | null;
  preselectedOfficeId: string | null;
  defaultPaymentTermsDays: number;
  currencySymbol: string;
  onSaveBills: (bills: Bill[], openPreviewAfter: boolean) => Promise<void>;
  onCancelEdit: () => void;
  onOpenNewOfficeModal: () => void;
  onUpdateMealOptionPrice: (mealOptionId: string, newPrice: number) => Promise<void>;
}

type BillCategoryKey = 'regular' | 'special' | 'snacks';

const BILL_CATEGORY_LABEL: Record<BillCategoryKey, string> = {
  regular: 'Regular Meal',
  special: 'Special Meal',
  snacks: 'Snacks',
};

function classifyMealCategory(item: BillLineItem): BillCategoryKey {
  const id = (item.mealOptionId || '').toLowerCase();
  const label = (item.label || '').toLowerCase();
  if (id === 'special-meal' || label.includes('special')) return 'special';
  if (id === 'snacks' || label.includes('snack')) return 'snacks';
  return 'regular';
}

type EntryMode = 'weekly' | 'summary';

interface WeeklyDateRow {
  id: string;
  date: string;
  quantities: Record<string, number>; // keyed by mealOption.id
}

const BULK_PRESETS = [0, 14, 15, 20, 25, 30];

function compressProofImage(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => resolve(rawUrl);
      img.onload = () => {
        const maxWidth = 1400;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        try {
          resolve(canvas.toDataURL('image/jpeg', 0.84));
        } catch {
          resolve(rawUrl);
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

function getWeekdayShort(isoDate: string): string {
  const dt = new Date(isoDate + 'T00:00:00');
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('en-IN', { weekday: 'short' });
}

function buildInitialSummaryItems(
  mealOptions: MealOption[],
  existingItems?: BillLineItem[]
): BillLineItem[] {
  const activeOptions = mealOptions.filter((m) => m.isActive);
  if (!existingItems || existingItems.length === 0) {
    return activeOptions.map((opt) => ({
      id: `li-${opt.id}-${crypto.randomUUID().slice(0, 6)}`,
      mealOptionId: opt.id,
      label: opt.name,
      quantity: 0,
      unitPrice: opt.defaultPrice,
    }));
  }

  const result = existingItems.map((item) => ({ ...item }));
  for (const opt of activeOptions) {
    const alreadyPresent = result.some(
      (i) => i.mealOptionId === opt.id || i.label === opt.name
    );
    if (!alreadyPresent) {
      result.push({
        id: `li-${opt.id}-${crypto.randomUUID().slice(0, 6)}`,
        mealOptionId: opt.id,
        label: opt.name,
        quantity: 0,
        unitPrice: opt.defaultPrice,
      });
    }
  }
  return result;
}

function extractWeeklyStateFromBill(
  bill: Bill,
  activeOptions: MealOption[]
): {
  rates: Record<string, number>;
  rows: WeeklyDateRow[];
  extraCustomItems: BillLineItem[];
} {
  const rates: Record<string, number> = {};
  for (const opt of activeOptions) {
    const matched = bill.items.find((i) => i.mealOptionId === opt.id);
    rates[opt.id] = matched ? matched.unitPrice : opt.defaultPrice;
  }

  const activeIds = new Set(activeOptions.map((o) => o.id));
  const dateMap = new Map<string, Record<string, number>>();
  const extraCustomItems: BillLineItem[] = [];

  for (const item of bill.items) {
    if (activeIds.has(item.mealOptionId)) {
      const dateKey = item.deliveryDate || bill.periodStart || bill.issueDate;
      const existing = dateMap.get(dateKey) || {};
      existing[item.mealOptionId] =
        (existing[item.mealOptionId] || 0) + (Number(item.quantity) || 0);
      dateMap.set(dateKey, existing);
    } else {
      extraCustomItems.push({ ...item });
    }
  }

  const sortedDates = Array.from(dateMap.keys()).sort();
  const rows: WeeklyDateRow[] = sortedDates.map((date) => ({
    id: `wrow-${date}-${crypto.randomUUID().slice(0, 5)}`,
    date,
    quantities: dateMap.get(date) || {},
  }));

  return { rates, rows, extraCustomItems };
}

export const BillBuilderView: React.FC<BillBuilderViewProps> = ({
  groups,
  offices,
  mealOptions,
  existingBills,
  editingBill,
  preselectedOfficeId,
  defaultPaymentTermsDays,
  currencySymbol,
  onSaveBills,
  onCancelEdit,
  onOpenNewOfficeModal,
  onUpdateMealOptionPrice,
}) => {
  const todayIso = getLocalTodayIso();
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();

  const activeOptions = useMemo(
    () => mealOptions.filter((m) => m.isActive),
    [mealOptions]
  );

  const [entryMode, setEntryMode] = useState<EntryMode>('weekly');
  const [skipSundays, setSkipSundays] = useState(true);
  const [splitByCategory, setSplitByCategory] = useState(true);
  const [groupFilter, setGroupFilter] = useState<string>('all');

  const [officeId, setOfficeId] = useState<string>('');
  const [officePrefix, setOfficePrefix] = useState<string>('OFC');
  const [billMonth, setBillMonth] = useState<number>(currentMonth);
  const [billYear, setBillYear] = useState<number>(currentYear);
  const [sequenceCount, setSequenceCount] = useState<number>(1);
  const [customInvoiceOverride, setCustomInvoiceOverride] = useState(false);
  const [manualInvoiceNumber, setManualInvoiceNumber] = useState('');

  const defaultWeek = useMemo(() => getWeekDateRange(todayIso, 5, 0), [todayIso]);

  const [issueDate, setIssueDate] = useState(todayIso);
  const [dueDate, setDueDate] = useState(
    addDaysToIsoDate(todayIso, defaultPaymentTermsDays)
  );
  const [periodStart, setPeriodStart] = useState(defaultWeek.start);
  const [periodEnd, setPeriodEnd] = useState(defaultWeek.end);

  // Weekly multi-date state
  const [mealRates, setMealRates] = useState<Record<string, number>>({});
  const [weeklyRows, setWeeklyRows] = useState<WeeklyDateRow[]>([]);
  const [extraCustomItems, setExtraCustomItems] = useState<BillLineItem[]>([]);

  // Summary mode state
  const [summaryItems, setSummaryItems] = useState<BillLineItem[]>(() =>
    buildInitialSummaryItems(mealOptions)
  );

  const [deliveryCharge, setDeliveryCharge] = useState<number>(0);
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [taxPercent, setTaxPercent] = useState<number>(0);
  const [overrideTotalEnabled, setOverrideTotalEnabled] = useState(false);
  const [manualTotalValue, setManualTotalValue] = useState<number>(0);

  const [amountPaid, setAmountPaid] = useState<number>(0);
  const [status, setStatus] = useState<BillStatus>('sent');
  const [notes, setNotes] = useState<string>('');
  const [orderedByName, setOrderedByName] = useState<string>('');
  const [orderedByMobile, setOrderedByMobile] = useState<string>('');
  const [orderProofImageDataUrl, setOrderProofImageDataUrl] = useState<string | null>(null);
  const proofFileInputRef = useRef<HTMLInputElement | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const initSessionRef = useRef<string | null>(null);

  const buildRatesMap = (opts: MealOption[], branchFoodPrice?: number) => {
    const map: Record<string, number> = {};
    for (const o of opts) {
      map[o.id] =
        o.id === 'regular-meal' && branchFoodPrice && branchFoodPrice > 0
          ? branchFoodPrice
          : o.defaultPrice;
    }
    return map;
  };

  const buildDefaultWeekRows = (startIso: string, endIso: string, skipSun: boolean) => {
    const dates = generateDateRange(
      startIso,
      endIso,
      skipSun ? 'sunday' : 'none'
    );
    return dates.map((date) => ({
      id: `wrow-${date}-${crypto.randomUUID().slice(0, 5)}`,
      date,
      quantities: {},
    }));
  };

  // Initialize form on create or edit (preserve entered rows when adding a branch mid-bill)
  useEffect(() => {
    const sessionKey = editingBill ? `edit:${editingBill.id}` : 'create';
    if (
      !editingBill &&
      initSessionRef.current === 'create' &&
      preselectedOfficeId
    ) {
      const newlySelected = offices.find((o) => o.id === preselectedOfficeId);
      if (newlySelected) {
        setGroupFilter(newlySelected.groupId || 'all');
        setOfficeId(newlySelected.id);
        setOfficePrefix(newlySelected.prefix);
        if (newlySelected.foodPrice > 0) {
          setMealRates((prev) => ({
            ...prev,
            'regular-meal': newlySelected.foodPrice,
          }));
        }
        setSequenceCount(
          getNextSequenceCount(
            existingBills,
            newlySelected.id,
            newlySelected.prefix,
            billMonth,
            billYear
          )
        );
      }
      return;
    }
    initSessionRef.current = sessionKey;

    if (editingBill) {
      const editOffice = offices.find((o) => o.id === editingBill.officeId);
      setGroupFilter(editOffice?.groupId || 'all');
      setOfficeId(editingBill.officeId);
      setOfficePrefix(editingBill.officePrefix);
      setBillMonth(editingBill.billMonth);
      setBillYear(editingBill.billYear);
      setSequenceCount(editingBill.sequenceCount);

      const standardNum = formatInvoiceNumber(
        editingBill.officePrefix,
        editingBill.billMonth,
        editingBill.billYear,
        editingBill.sequenceCount
      );
      if (editingBill.invoiceNumber !== standardNum) {
        setCustomInvoiceOverride(true);
        setManualInvoiceNumber(editingBill.invoiceNumber);
      } else {
        setCustomInvoiceOverride(false);
        setManualInvoiceNumber(standardNum);
      }

      setIssueDate(editingBill.issueDate);
      setDueDate(editingBill.dueDate);
      setPeriodStart(editingBill.periodStart);
      setPeriodEnd(editingBill.periodEnd);

      const hasDatedItems = editingBill.items.some((i) => Boolean(i.deliveryDate));
      if (hasDatedItems) {
        setEntryMode('weekly');
        const extracted = extractWeeklyStateFromBill(editingBill, activeOptions);
        setMealRates(extracted.rates);
        setWeeklyRows(
          extracted.rows.length > 0
            ? extracted.rows
            : buildDefaultWeekRows(editingBill.periodStart, editingBill.periodEnd, true)
        );
        setExtraCustomItems(extracted.extraCustomItems);
      } else {
        setEntryMode('summary');
        setSummaryItems(buildInitialSummaryItems(mealOptions, editingBill.items));
        setMealRates(buildRatesMap(activeOptions));
        setWeeklyRows(
          buildDefaultWeekRows(editingBill.periodStart, editingBill.periodEnd, true)
        );
        setExtraCustomItems([]);
      }

      setDeliveryCharge(editingBill.deliveryCharge);
      setDiscountAmount(editingBill.discountAmount);
      setTaxPercent(editingBill.taxPercent);
      setOverrideTotalEnabled(editingBill.manualTotalOverride !== null);
      setManualTotalValue(editingBill.manualTotalOverride ?? 0);
      setAmountPaid(editingBill.amountPaid);
      setStatus(editingBill.status);
      setNotes(editingBill.notes);
      setOrderedByName(editingBill.orderedByName || '');
      setOrderedByMobile(editingBill.orderedByMobile || '');
      setOrderProofImageDataUrl(editingBill.orderProofImageDataUrl || null);
      setError('');
      return;
    }

    // Create mode (defaults to Weekly Multi-Date Mon-Fri!)
    const targetOffice =
      offices.find((o) => o.id === preselectedOfficeId) || offices[0];
    setGroupFilter(targetOffice?.groupId || 'all');
    if (targetOffice) {
      setOfficeId(targetOffice.id);
      setOfficePrefix(targetOffice.prefix);
      const nextSeq = getNextSequenceCount(
        existingBills,
        targetOffice.id,
        targetOffice.prefix,
        currentMonth,
        currentYear
      );
      setSequenceCount(nextSeq);
      setManualInvoiceNumber(
        formatInvoiceNumber(
          targetOffice.prefix,
          currentMonth,
          currentYear,
          nextSeq
        )
      );
    }

    setEntryMode('weekly');
    setSplitByCategory(true);
    setBillMonth(currentMonth);
    setBillYear(currentYear);
    setCustomInvoiceOverride(false);
    setIssueDate(todayIso);
    setDueDate(addDaysToIsoDate(todayIso, defaultPaymentTermsDays));
    setPeriodStart(defaultWeek.start);
    setPeriodEnd(defaultWeek.end);
    setMealRates(buildRatesMap(activeOptions, targetOffice?.foodPrice));
    setWeeklyRows(buildDefaultWeekRows(defaultWeek.start, defaultWeek.end, true));
    setExtraCustomItems([]);
    setSummaryItems(
      buildInitialSummaryItems(mealOptions).map((item) =>
        item.mealOptionId === 'regular-meal' && targetOffice?.foodPrice
          ? { ...item, unitPrice: targetOffice.foodPrice }
          : item
      )
    );
    setDeliveryCharge(0);
    setDiscountAmount(0);
    setTaxPercent(0);
    setOverrideTotalEnabled(false);
    setManualTotalValue(0);
    setAmountPaid(0);
    setStatus('sent');
    setNotes('');
    setOrderedByName('');
    setOrderedByMobile('');
    setOrderProofImageDataUrl(null);
    setError('');
  }, [editingBill, preselectedOfficeId]);

  useEffect(() => {
    if (!editingBill && !officeId && offices.length > 0) {
      const first = offices[0];
      setOfficeId(first.id);
      setOfficePrefix(first.prefix);
      setSequenceCount(
        getNextSequenceCount(
          existingBills,
          first.id,
          first.prefix,
          billMonth,
          billYear
        )
      );
    }
  }, [offices, officeId, editingBill]);

  const selectedOffice = offices.find((o) => o.id === officeId);

  const computedInvoiceNumber = useMemo(() => {
    if (customInvoiceOverride && manualInvoiceNumber.trim()) {
      return manualInvoiceNumber.trim().toUpperCase();
    }
    return formatInvoiceNumber(officePrefix, billMonth, billYear, sequenceCount);
  }, [
    customInvoiceOverride,
    manualInvoiceNumber,
    officePrefix,
    billMonth,
    billYear,
    sequenceCount,
  ]);

  const duplicateInvoiceWarning = useMemo(() => {
    return existingBills.some(
      (b) =>
        b.id !== editingBill?.id &&
        b.invoiceNumber.toUpperCase() === computedInvoiceNumber.toUpperCase()
    );
  }, [existingBills, editingBill, computedInvoiceNumber]);

  // Flatten active entry mode into BillLineItem[] for live calculation & saving
  const effectiveLineItems = useMemo<BillLineItem[]>(() => {
    if (entryMode === 'summary') {
      return summaryItems;
    }

    const generated: BillLineItem[] = [];
    const sortedRows = [...weeklyRows].sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    for (const row of sortedRows) {
      for (const opt of activeOptions) {
        const qty = Math.max(0, Number(row.quantities[opt.id]) || 0);
        if (qty > 0) {
          generated.push({
            id: `li-${row.id}-${opt.id}`,
            mealOptionId: opt.id,
            label: opt.name,
            quantity: qty,
            unitPrice: Math.max(
              0,
              Number(mealRates[opt.id] ?? opt.defaultPrice) || 0
            ),
            deliveryDate: row.date,
          });
        }
      }
    }
    return [...generated, ...extraCustomItems];
  }, [entryMode, summaryItems, weeklyRows, activeOptions, mealRates, extraCustomItems]);

  // Plan 1 or multiple separate bills (splitting Regular Meal, Special Meal, and Snacks)
  const plannedBills = useMemo(() => {
    const nonEmpty = effectiveLineItems.filter((i) => i.quantity > 0);
    const basePrefix = deriveOfficePrefix(
      officePrefix || selectedOffice?.prefix || 'OFC'
    );
    const baseSeq = Math.max(1, Number(sequenceCount) || 1);

    type BucketDraft = {
      category: BillCategoryKey;
      categoryLabel: string;
      items: BillLineItem[];
    };

    let buckets: BucketDraft[] = [];
    if (editingBill || !splitByCategory) {
      buckets = [
        {
          category: 'regular',
          categoryLabel: 'Combined Bill',
          items: nonEmpty,
        },
      ];
    } else {
      const grouped: Record<BillCategoryKey, BillLineItem[]> = {
        regular: [],
        special: [],
        snacks: [],
      };
      for (const item of nonEmpty) {
        grouped[classifyMealCategory(item)].push(item);
      }
      (['regular', 'special', 'snacks'] as BillCategoryKey[]).forEach((cat) => {
        if (grouped[cat].length > 0) {
          buckets.push({
            category: cat,
            categoryLabel: BILL_CATEGORY_LABEL[cat],
            items: grouped[cat],
          });
        }
      });
      if (buckets.length === 0) {
        buckets = [
          {
            category: 'regular',
            categoryLabel: BILL_CATEGORY_LABEL.regular,
            items: [],
          },
        ];
      }
    }

    const isSplitMulti = buckets.length > 1;
    let remainingPaid = Math.max(0, Number(amountPaid) || 0);

    return buckets.map((bucket, idx) => {
      const seq = baseSeq + idx;
      const invNum =
        idx === 0 && customInvoiceOverride && manualInvoiceNumber.trim()
          ? manualInvoiceNumber.trim().toUpperCase()
          : formatInvoiceNumber(basePrefix, billMonth, billYear, seq);

      const activeDates = bucket.items
        .map((i) => i.deliveryDate)
        .filter((d): d is string => Boolean(d))
        .sort();
      const bPeriodStart =
        activeDates.length > 0 ? activeDates[0] : periodStart;
      const bPeriodEnd =
        activeDates.length > 0
          ? activeDates[activeDates.length - 1]
          : periodEnd;

      const bDelivery = idx === 0 ? Math.max(0, Number(deliveryCharge) || 0) : 0;
      const bDiscount = idx === 0 ? Math.max(0, Number(discountAmount) || 0) : 0;
      const bTax = Math.max(0, Number(taxPercent) || 0);
      const bOverride =
        !isSplitMulti && overrideTotalEnabled
          ? Math.max(0, Number(manualTotalValue) || 0)
          : null;

      const prePaidTotals = calculateBillTotals({
        items: bucket.items,
        deliveryCharge: bDelivery,
        discountAmount: bDiscount,
        taxPercent: bTax,
        manualTotalOverride: bOverride,
        amountPaid: 0,
      });

      let bPaid = 0;
      let bStatus: BillStatus = status;
      if (status === 'paid') {
        bPaid = prePaidTotals.finalTotal;
        bStatus = 'paid';
      } else if (isSplitMulti) {
        bPaid = Math.min(prePaidTotals.finalTotal, remainingPaid);
        remainingPaid = Math.max(0, remainingPaid - bPaid);
        if (bPaid >= prePaidTotals.finalTotal && prePaidTotals.finalTotal > 0) {
          bStatus = 'paid';
        } else if (bPaid > 0) {
          bStatus = 'partial';
        }
      } else {
        bPaid = remainingPaid;
      }

      const finalTotals = calculateBillTotals({
        items: bucket.items,
        deliveryCharge: bDelivery,
        discountAmount: bDiscount,
        taxPercent: bTax,
        manualTotalOverride: bOverride,
        amountPaid: bPaid,
      });

      const trimmedNote = notes.trim();
      let bNotes = trimmedNote;
      if (!editingBill && bucket.category !== 'regular') {
        const tag = `${bucket.categoryLabel} bill`;
        if (!trimmedNote) {
          bNotes = tag;
        } else if (
          !trimmedNote.toLowerCase().includes(bucket.categoryLabel.toLowerCase())
        ) {
          bNotes = `${trimmedNote} — ${tag}`;
        }
      }

      return {
        ...bucket,
        sequenceCount: seq,
        invoiceNumber: invNum,
        periodStart: bPeriodStart,
        periodEnd: bPeriodEnd,
        deliveryCharge: bDelivery,
        discountAmount: bDiscount,
        taxPercent: bTax,
        manualTotalOverride: bOverride,
        amountPaid: bPaid,
        status: bStatus,
        notes: bNotes,
        totals: finalTotals,
      };
    });
  }, [
    effectiveLineItems,
    editingBill,
    splitByCategory,
    officePrefix,
    selectedOffice,
    sequenceCount,
    customInvoiceOverride,
    manualInvoiceNumber,
    billMonth,
    billYear,
    periodStart,
    periodEnd,
    deliveryCharge,
    discountAmount,
    taxPercent,
    overrideTotalEnabled,
    manualTotalValue,
    amountPaid,
    status,
    notes,
  ]);

  const totals = useMemo(() => {
    const first = plannedBills[0];
    if (plannedBills.length === 1 && first) {
      return first.totals;
    }
    return calculateBillTotals({
      items: effectiveLineItems,
      deliveryCharge,
      discountAmount,
      taxPercent,
      manualTotalOverride: null,
      amountPaid,
    });
  }, [
    plannedBills,
    effectiveLineItems,
    deliveryCharge,
    discountAmount,
    taxPercent,
    amountPaid,
  ]);

  // Column totals for Weekly Multi-Date footer
  const weeklyColumnSums = useMemo(() => {
    const sums: Record<string, number> = {};
    for (const opt of activeOptions) sums[opt.id] = 0;
    for (const row of weeklyRows) {
      for (const opt of activeOptions) {
        sums[opt.id] += Math.max(0, Number(row.quantities[opt.id]) || 0);
      }
    }
    return sums;
  }, [weeklyRows, activeOptions]);

  const filteredOfficesForGroup = useMemo(() => {
    if (groupFilter === 'all') return offices;
    return offices.filter((o) => (o.groupId || '') === groupFilter);
  }, [offices, groupFilter]);

  const handleGroupFilterChange = (nextGroupId: string) => {
    setGroupFilter(nextGroupId);
    if (nextGroupId === 'all') return;
    const groupOffices = offices.filter((o) => (o.groupId || '') === nextGroupId);
    if (groupOffices.length > 0 && !groupOffices.some((o) => o.id === officeId)) {
      handleOfficeSelect(groupOffices[0].id);
    }
  };

  const handleOfficeSelect = (nextOfficeId: string) => {
    setOfficeId(nextOfficeId);
    const nextOffice = offices.find((o) => o.id === nextOfficeId);
    if (nextOffice) {
      setOfficePrefix(nextOffice.prefix);
      if (nextOffice.foodPrice > 0) {
        setMealRates((prev) => ({
          ...prev,
          'regular-meal': nextOffice.foodPrice,
        }));
        setSummaryItems((prev) =>
          prev.map((item) =>
            item.mealOptionId === 'regular-meal'
              ? { ...item, unitPrice: nextOffice.foodPrice }
              : item
          )
        );
      }
      if (!editingBill) {
        const nextSeq = getNextSequenceCount(
          existingBills,
          nextOffice.id,
          nextOffice.prefix,
          billMonth,
          billYear
        );
        setSequenceCount(nextSeq);
      }
    }
  };

  const handleMonthYearChange = (nextMonth: number, nextYear: number) => {
    setBillMonth(nextMonth);
    setBillYear(nextYear);
    if (!editingBill && selectedOffice) {
      const nextSeq = getNextSequenceCount(
        existingBills,
        selectedOffice.id,
        officePrefix,
        nextMonth,
        nextYear
      );
      setSequenceCount(nextSeq);
    }
  };

  // Switch cleanly between weekly & summary preserving entered counts
  const handleSwitchMode = (targetMode: EntryMode) => {
    if (targetMode === entryMode) return;
    if (targetMode === 'summary') {
      const nextSummary = activeOptions.map((opt) => ({
        id: `li-${opt.id}-${crypto.randomUUID().slice(0, 6)}`,
        mealOptionId: opt.id,
        label: opt.name,
        quantity: weeklyColumnSums[opt.id] || 0,
        unitPrice: mealRates[opt.id] ?? opt.defaultPrice,
      }));
      setSummaryItems([...nextSummary, ...extraCustomItems]);
      setEntryMode('summary');
    } else {
      const nextRates: Record<string, number> = {};
      const firstRowQty: Record<string, number> = {};
      const extras: BillLineItem[] = [];
      const activeIds = new Set(activeOptions.map((o) => o.id));
      for (const item of summaryItems) {
        if (activeIds.has(item.mealOptionId)) {
          nextRates[item.mealOptionId] = item.unitPrice;
          firstRowQty[item.mealOptionId] =
            (firstRowQty[item.mealOptionId] || 0) + item.quantity;
        } else {
          extras.push(item);
        }
      }
      setMealRates((prev) => ({ ...prev, ...nextRates }));
      if (weeklyRows.length === 0) {
        setWeeklyRows([
          {
            id: `wrow-${periodStart || todayIso}`,
            date: periodStart || todayIso,
            quantities: firstRowQty,
          },
        ]);
      } else {
        const hasAnyWeeklyQty = weeklyRows.some((r) =>
          Object.values(r.quantities).some((q) => q > 0)
        );
        if (!hasAnyWeeklyQty) {
          setWeeklyRows((prev) =>
            prev.map((r, idx) =>
              idx === 0 ? { ...r, quantities: firstRowQty } : r
            )
          );
        }
      }
      setExtraCustomItems(extras);
      setEntryMode('weekly');
    }
  };

  // Weekly grid actions
  const applyWeekPreset = (daysCount: 5 | 6, weekOffset: number) => {
    const range = getWeekDateRange(todayIso, daysCount, weekOffset);
    setPeriodStart(range.start);
    setPeriodEnd(range.end);
    const dates = generateDateRange(
      range.start,
      range.end,
      skipSundays ? 'sunday' : 'none'
    );
    setWeeklyRows((prev) => {
      const byDate = new Map(prev.map((r) => [r.date, r]));
      return dates.map(
        (d) =>
          byDate.get(d) || {
            id: `wrow-${d}-${crypto.randomUUID().slice(0, 5)}`,
            date: d,
            quantities: {},
          }
      );
    });
    if (entryMode !== 'weekly') setEntryMode('weekly');
  };

  const generateRowsFromPeriod = () => {
    const dates = generateDateRange(
      periodStart,
      periodEnd,
      skipSundays ? 'sunday' : 'none'
    );
    if (dates.length === 0) return;
    setWeeklyRows((prev) => {
      const byDate = new Map(prev.map((r) => [r.date, r]));
      return dates.map(
        (d) =>
          byDate.get(d) || {
            id: `wrow-${d}-${crypto.randomUUID().slice(0, 5)}`,
            date: d,
            quantities: {},
          }
      );
    });
  };

  const addSingleDateRow = () => {
    const lastDate =
      weeklyRows.length > 0
        ? [...weeklyRows].sort((a, b) => a.date.localeCompare(b.date))[
            weeklyRows.length - 1
          ].date
        : periodStart || todayIso;
    let nextDate = weeklyRows.length > 0 ? addDaysToIsoDate(lastDate, 1) : lastDate;
    if (skipSundays && new Date(nextDate + 'T00:00:00').getDay() === 0) {
      nextDate = addDaysToIsoDate(nextDate, 1);
    }
    setWeeklyRows((prev) => [
      ...prev,
      {
        id: `wrow-${nextDate}-${crypto.randomUUID().slice(0, 5)}`,
        date: nextDate,
        quantities: {},
      },
    ]);
    if (!periodEnd || nextDate > periodEnd) {
      setPeriodEnd(nextDate);
    }
  };

  const updateWeeklyRowDate = (rowId: string, newDate: string) => {
    setWeeklyRows((prev) =>
      prev.map((r) => (r.id === rowId ? { ...r, date: newDate } : r))
    );
  };

  const updateWeeklyCellQty = (
    rowId: string,
    mealOptionId: string,
    qty: number
  ) => {
    const clean = Math.max(0, Number(qty) || 0);
    setWeeklyRows((prev) =>
      prev.map((r) =>
        r.id === rowId
          ? { ...r, quantities: { ...r.quantities, [mealOptionId]: clean } }
          : r
      )
    );
  };

  const copyPrevRowToRow = (index: number) => {
    if (index <= 0) return;
    setWeeklyRows((prev) =>
      prev.map((r, idx) =>
        idx === index
          ? { ...r, quantities: { ...prev[index - 1].quantities } }
          : r
      )
    );
  };

  const removeWeeklyRow = (rowId: string) => {
    setWeeklyRows((prev) => prev.filter((r) => r.id !== rowId));
  };

  // Extra custom items (usable in both modes)
  const addExtraCustomRow = () => {
    const targetSetter =
      entryMode === 'weekly' ? setExtraCustomItems : setSummaryItems;
    targetSetter((prev) => [
      ...prev,
      {
        id: `li-custom-${crypto.randomUUID().slice(0, 6)}`,
        mealOptionId: 'custom',
        label: 'Extra Lunch / Custom Item',
        quantity: 14,
        unitPrice: mealOptions[0]?.defaultPrice ?? 85,
        deliveryDate: periodStart || todayIso,
      },
    ]);
  };

  const updateExtraItem = (itemId: string, patch: Partial<BillLineItem>) => {
    setExtraCustomItems((prev) =>
      prev.map((i) => (i.id === itemId ? { ...i, ...patch } : i))
    );
  };

  const removeExtraItem = (itemId: string) => {
    setExtraCustomItems((prev) => prev.filter((i) => i.id !== itemId));
  };

  // Summary mode actions
  const updateSummaryItem = (itemId: string, patch: Partial<BillLineItem>) => {
    setSummaryItems((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, ...patch } : item))
    );
  };

  const duplicateSummaryRow = (source: BillLineItem) => {
    const baseDate = source.deliveryDate || periodStart || todayIso;
    const nextDate = source.deliveryDate
      ? addDaysToIsoDate(baseDate, 1)
      : baseDate;
    setSummaryItems((prev) => {
      const idx = prev.findIndex((i) => i.id === source.id);
      const clone: BillLineItem = {
        ...source,
        id: `li-day-${crypto.randomUUID().slice(0, 6)}`,
        deliveryDate: nextDate,
      };
      const copy = [...prev];
      copy.splice(idx + 1, 0, clone);
      return copy;
    });
  };

  const removeSummaryRow = (itemId: string) => {
    setSummaryItems((prev) => prev.filter((item) => item.id !== itemId));
  };

  const handleProofFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressProofImage(file);
      setOrderProofImageDataUrl(compressed);
    } catch {
      setError('Could not load selected proof image.');
    } finally {
      e.target.value = '';
    }
  };

  const handleProofPaste = async (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const blob = item.getAsFile();
        if (blob) {
          e.preventDefault();
          try {
            const compressed = await compressProofImage(blob);
            setOrderProofImageDataUrl(compressed);
          } catch {
            setError('Could not paste screenshot image.');
          }
          break;
        }
      }
    }
  };

  const handleSave = async (openPreviewAfter: boolean) => {
    if (!selectedOffice) {
      setError('Please select or add a Corporate Office first.');
      return;
    }

    const nonEmptyItems = effectiveLineItems.filter((i) => i.quantity > 0);
    if (nonEmptyItems.length === 0 && !overrideTotalEnabled) {
      setError(
        'Please enter a lunch count for at least one date/meal option, or enable manual total override.'
      );
      return;
    }

    setError('');
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const basePrefix = deriveOfficePrefix(officePrefix || selectedOffice.prefix);

      const billsToSave: Bill[] = plannedBills.map((planned) => {
        const billId = editingBill
          ? editingBill.id
          : `bill-${crypto.randomUUID().slice(0, 8)}`;

        return {
          id: billId,
          officeId: selectedOffice.id,
          groupNameSnapshot: selectedOffice.groupName || '',
          companyNameSnapshot: selectedOffice.companyName || selectedOffice.name,
          officeNameSnapshot: selectedOffice.name,
          officePrefix: basePrefix,
          billMonth,
          billYear,
          sequenceCount: planned.sequenceCount,
          invoiceNumber: planned.invoiceNumber,
          issueDate,
          dueDate,
          periodStart: planned.periodStart,
          periodEnd: planned.periodEnd,
          items: planned.items.map((i, idx) => ({
            ...i,
            id: `li-${billId}-${idx}-${crypto.randomUUID().slice(0, 5)}`,
            label: i.label.trim() || 'Lunch Item',
            quantity: Math.max(0, Number(i.quantity) || 0),
            unitPrice: Math.max(0, Number(i.unitPrice) || 0),
          })),
          deliveryCharge: planned.deliveryCharge,
          discountAmount: planned.discountAmount,
          taxPercent: planned.taxPercent,
          manualTotalOverride: planned.manualTotalOverride,
          amountPaid: planned.amountPaid,
          status: planned.status,
          notes: planned.notes,
          orderedByName: orderedByName.trim(),
          orderedByMobile: orderedByMobile.trim(),
          orderProofImageDataUrl: orderProofImageDataUrl || null,
          createdAt: editingBill ? editingBill.createdAt : now,
          updatedAt: now,
        };
      });

      await onSaveBills(billsToSave, openPreviewAfter);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to save bill. Make sure the Flask backend is running.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="builder-layout">
      {/* LEFT COLUMN: Office, Invoice Numbering, Weekly Multi-Date Delivery Log */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {error && (
          <div
            style={{
              background: 'var(--rose-soft)',
              color: 'var(--rose)',
              border: '1px solid var(--rose-border)',
              padding: '11px 14px',
              borderRadius: 0,
              fontSize: 13.5,
              fontWeight: 500,
            }}
          >
            {error}
          </div>
        )}

        {/* 1. Corporate Office & Invoice Numbering */}
        <div className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Building2 size={17} color="var(--accent)" />
              <h2>
                {editingBill
                  ? `Editing Bill — ${editingBill.invoiceNumber}`
                  : '1. Corporate Office & Weekly Invoice Number'}
              </h2>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onOpenNewOfficeModal}
            >
              <Plus size={14} />
              Add New Office
            </button>
          </div>

          <div
            className="card-body"
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <div className="invoice-banner">
              <div>
                <div
                  style={{
                    fontSize: 11.5,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    color: '#9a3412',
                  }}
                >
                  Generated Invoice Number (3-Letter Office • MM • YY • Count)
                </div>
                <div className="invoice-code">{computedInvoiceNumber}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: '#7c2d12',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={customInvoiceOverride}
                    onChange={(e) => {
                      setCustomInvoiceOverride(e.target.checked);
                      if (e.target.checked && !manualInvoiceNumber) {
                        setManualInvoiceNumber(computedInvoiceNumber);
                      }
                    }}
                  />
                  Custom Invoice #
                </label>
              </div>
            </div>

            {duplicateInvoiceWarning && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 12px',
                  borderRadius: 0,
                  background: 'var(--amber-soft)',
                  border: '1px solid var(--amber-border)',
                  color: '#92400e',
                  fontSize: 12.5,
                }}
              >
                <AlertTriangle size={15} />
                <span>
                  Another bill already has invoice number{' '}
                  <strong className="mono">{computedInvoiceNumber}</strong>. You
                  can adjust the bill sequence count below.
                </span>
              </div>
            )}

            <div className="form-grid">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="form-grid">
                  <div className="field">
                    <label>Main Group</label>
                    <select
                      className="select"
                      value={groupFilter}
                      onChange={(e) => handleGroupFilterChange(e.target.value)}
                    >
                      <option value="all">All Groups ({offices.length})</option>
                      {groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name} ({currencySymbol}
                          {g.defaultFoodPrice})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field">
                    <label>Branch / Customer *</label>
                    <select
                      className="select"
                      value={officeId}
                      onChange={(e) => handleOfficeSelect(e.target.value)}
                    >
                      {filteredOfficesForGroup.length === 0 && (
                        <option value="">No branches — click + Add New Office</option>
                      )}
                      {filteredOfficesForGroup.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name} ({currencySymbol}
                          {o.foodPrice})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {selectedOffice && (
                  <div
                    style={{
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border)',
                      borderRadius: 0,
                      padding: '7px 10px',
                    }}
                  >
                    <strong>{selectedOffice.companyName || selectedOffice.name}</strong>
                    {selectedOffice.groupName ? ` • ${selectedOffice.groupName}` : ''}
                    {' • '}
                    <span style={{ color: 'var(--accent)', fontWeight: 700 }}>
                      Food Rate: {formatCurrency(selectedOffice.foodPrice, currencySymbol)}
                    </span>
                    {selectedOffice.address ? (
                      <div style={{ color: 'var(--text-muted)', marginTop: 2 }}>
                        {selectedOffice.address}
                      </div>
                    ) : null}
                  </div>
                )}
              </div>

              {customInvoiceOverride ? (
                <div className="field">
                  <label>Custom Invoice Number</label>
                  <input
                    className="input mono"
                    value={manualInvoiceNumber}
                    onChange={(e) => setManualInvoiceNumber(e.target.value)}
                    placeholder="TCS-12-26-02"
                  />
                </div>
              ) : (
                <div className="form-grid-4">
                  <div className="field">
                    <label>3-Letter</label>
                    <input
                      className="input mono"
                      maxLength={3}
                      value={officePrefix}
                      onChange={(e) => {
                        const cleanPrefix = e.target.value
                          .replace(/[^a-zA-Z0-9]/g, '')
                          .toUpperCase();
                        setOfficePrefix(cleanPrefix);
                        if (!editingBill && cleanPrefix.length === 3 && selectedOffice) {
                          setSequenceCount(
                            getNextSequenceCount(
                              existingBills,
                              selectedOffice.id,
                              cleanPrefix,
                              billMonth,
                              billYear
                            )
                          );
                        }
                      }}
                    />
                  </div>
                  <div className="field">
                    <label>Month</label>
                    <select
                      className="select tabular"
                      value={billMonth}
                      onChange={(e) =>
                        handleMonthYearChange(Number(e.target.value), billYear)
                      }
                    >
                      {Array.from({ length: 12 }, (_, idx) => idx + 1).map(
                        (m) => (
                          <option key={m} value={m}>
                            {String(m).padStart(2, '0')} ({getMonthName(m)})
                          </option>
                        )
                      )}
                    </select>
                  </div>
                  <div className="field">
                    <label>Year</label>
                    <input
                      className="input tabular"
                      type="number"
                      min={2020}
                      max={2099}
                      value={billYear}
                      onChange={(e) =>
                        handleMonthYearChange(
                          billMonth,
                          Number(e.target.value) || currentYear
                        )
                      }
                    />
                  </div>
                  <div className="field">
                    <label>Bill Count #</label>
                    <input
                      className="input mono tabular"
                      type="number"
                      min={1}
                      value={sequenceCount}
                      onChange={(e) =>
                        setSequenceCount(
                          Math.max(1, Number(e.target.value) || 1)
                        )
                      }
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Quick Weekly Presets */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 8,
                paddingTop: 4,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: 'var(--text-muted)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <CalendarDays size={14} /> Quick Week:
                </span>
                <button
                  type="button"
                  className="chip"
                  onClick={() => applyWeekPreset(5, 0)}
                >
                  This Week (Mon–Fri)
                </button>
                <button
                  type="button"
                  className="chip"
                  onClick={() => applyWeekPreset(6, 0)}
                >
                  This Week (Mon–Sat)
                </button>
                <button
                  type="button"
                  className="chip"
                  onClick={() => applyWeekPreset(5, -1)}
                >
                  Last Week (Mon–Fri)
                </button>
              </div>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={skipSundays}
                  onChange={(e) => setSkipSundays(e.target.checked)}
                />
                Skip Sundays
              </label>
            </div>

            <div className="form-grid-4">
              <div className="field">
                <label>Week / Period From</label>
                <input
                  className="input"
                  type="date"
                  value={periodStart}
                  onChange={(e) => setPeriodStart(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Week / Period To</label>
                <input
                  className="input"
                  type="date"
                  value={periodEnd}
                  onChange={(e) => setPeriodEnd(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Issue Date</label>
                <input
                  className="input"
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Payment Due Date</label>
                <input
                  className="input"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>

        {/* 2. Multi-Date Weekly Delivery Grid OR Quick Summary */}
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <h2>2. Lunch Deliveries &amp; Prices</h2>
              <span className="badge badge-draft tabular">
                {entryMode === 'weekly'
                  ? `${weeklyRows.length} date(s)`
                  : 'Summary'}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div
                style={{
                  display: 'inline-flex',
                  padding: 3,
                  borderRadius: 0,
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border)',
                }}
              >
                <button
                  type="button"
                  className={`btn btn-sm ${
                    entryMode === 'weekly' ? 'btn-primary' : 'btn-ghost'
                  }`}
                  style={{ padding: '4px 10px' }}
                  onClick={() => handleSwitchMode('weekly')}
                >
                  Weekly Multi-Date
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${
                    entryMode === 'summary' ? 'btn-primary' : 'btn-ghost'
                  }`}
                  style={{ padding: '4px 10px' }}
                  onClick={() => handleSwitchMode('summary')}
                >
                  Quick Summary
                </button>
              </div>
            </div>
          </div>

          {entryMode === 'weekly' ? (
            <div
              className="card-body"
              style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
            >
              {/* Unit Price Strip for Regular Meal, Special Meal, Snacks */}
              <div
                style={{
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border)',
                  borderRadius: 0,
                  padding: '12px 14px',
                }}
              >
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: 'var(--text-secondary)',
                    marginBottom: 8,
                  }}
                >
                  Unit Price Per Meal ({currencySymbol}) — applies across all dates in this bill
                </div>
                <div className="form-grid-3">
                  {activeOptions.map((opt) => {
                    const currentRate = mealRates[opt.id] ?? opt.defaultPrice;
                    const rateDiffers = currentRate !== opt.defaultPrice;
                    return (
                      <div key={opt.id} className="field">
                        <label>{opt.name}</label>
                        <input
                          className="input tabular"
                          type="number"
                          min={0}
                          step="any"
                          value={currentRate}
                          onChange={(e) =>
                            setMealRates((prev) => ({
                              ...prev,
                              [opt.id]: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                        />
                        {rateDiffers && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{
                              padding: '2px 0',
                              fontSize: 11,
                              color: 'var(--accent)',
                              justifyContent: 'flex-start',
                            }}
                            onClick={() =>
                              onUpdateMealOptionPrice(opt.id, currentRate)
                            }
                          >
                            Save as default rate
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Date Controls */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={addSingleDateRow}
                  >
                    <Plus size={14} />
                    Add Date
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={generateRowsFromPeriod}
                    title={`Generate dates from ${formatDisplayDate(periodStart)} to ${formatDisplayDate(periodEnd)}`}
                  >
                    <CalendarDays size={14} />
                    Fill Period Dates ({formatDisplayDate(periodStart)} →{' '}
                    {formatDisplayDate(periodEnd)})
                  </button>
                </div>

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={addExtraCustomRow}
                >
                  <Plus size={14} />
                  Extra Custom Item
                </button>
              </div>

              {/* Multi-Date Delivery Matrix Table (Desktop) */}
              <div
                className="table-wrap desktop-only-table"
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: 0,
                }}
              >
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ minWidth: 165 }}>Delivery Date</th>
                      {activeOptions.map((opt) => (
                        <th key={opt.id} className="text-right" style={{ minWidth: 100 }}>
                          {opt.name}
                          <div
                            style={{
                              fontSize: 10.5,
                              fontWeight: 500,
                              textTransform: 'none',
                              color: 'var(--text-muted)',
                            }}
                          >
                            @{formatCurrency(mealRates[opt.id] ?? opt.defaultPrice, currencySymbol)}
                          </div>
                        </th>
                      ))}
                      <th className="text-right" style={{ minWidth: 100 }}>
                        Day Total
                      </th>
                      <th className="text-right" style={{ width: 84 }}>
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {weeklyRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={activeOptions.length + 3}
                          style={{
                            textAlign: 'center',
                            padding: 24,
                            color: 'var(--text-muted)',
                          }}
                        >
                          No dates added yet. Click &ldquo;Add Date&rdquo; or
                          &ldquo;Fill Period Dates&rdquo; above.
                        </td>
                      </tr>
                    ) : (
                      weeklyRows.map((row, idx) => {
                        const dayAmount = activeOptions.reduce((sum, opt) => {
                          const qty = Math.max(
                            0,
                            Number(row.quantities[opt.id]) || 0
                          );
                          const rate = Math.max(
                            0,
                            Number(mealRates[opt.id] ?? opt.defaultPrice) || 0
                          );
                          return sum + qty * rate;
                        }, 0);

                        return (
                          <tr key={row.id}>
                            <td>
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 6,
                                }}
                              >
                                <input
                                  className="input"
                                  type="date"
                                  style={{ padding: '5px 8px', fontSize: 13 }}
                                  value={row.date}
                                  onChange={(e) =>
                                    updateWeeklyRowDate(row.id, e.target.value)
                                  }
                                />
                                <span
                                  style={{
                                    fontSize: 11.5,
                                    fontWeight: 600,
                                    color: 'var(--text-muted)',
                                    minWidth: 28,
                                  }}
                                >
                                  {getWeekdayShort(row.date)}
                                </span>
                              </div>
                            </td>

                            {activeOptions.map((opt) => (
                              <td key={opt.id} className="text-right">
                                <input
                                  className="input tabular"
                                  type="number"
                                  min={0}
                                  placeholder="0"
                                  style={{
                                    width: 82,
                                    marginLeft: 'auto',
                                    textAlign: 'right',
                                    padding: '6px 8px',
                                    fontWeight: 700,
                                  }}
                                  value={row.quantities[opt.id] || ''}
                                  onChange={(e) =>
                                    updateWeeklyCellQty(
                                      row.id,
                                      opt.id,
                                      Number(e.target.value)
                                    )
                                  }
                                />
                              </td>
                            ))}

                            <td
                              className="text-right tabular"
                              style={{ fontWeight: 700 }}
                            >
                              {formatCurrency(dayAmount, currencySymbol)}
                            </td>

                            <td className="text-right">
                              <div
                                style={{
                                  display: 'inline-flex',
                                  gap: 2,
                                  justifyContent: 'flex-end',
                                }}
                              >
                                {idx > 0 && (
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn-icon"
                                    title="Copy counts from previous date"
                                    onClick={() => copyPrevRowToRow(idx)}
                                  >
                                    <CopyPlus size={14} />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="btn btn-danger-ghost btn-icon"
                                  title="Remove date row"
                                  onClick={() => removeWeeklyRow(row.id)}
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  {weeklyRows.length > 0 && (
                    <tfoot>
                      <tr style={{ background: 'var(--bg-subtle)', fontWeight: 700 }}>
                        <td>Weekly Totals</td>
                        {activeOptions.map((opt) => (
                          <td key={opt.id} className="text-right tabular">
                            {weeklyColumnSums[opt.id] || 0}
                          </td>
                        ))}
                        <td className="text-right tabular" style={{ color: 'var(--accent)' }}>
                          {formatCurrency(
                            activeOptions.reduce(
                              (sum, opt) =>
                                sum +
                                (weeklyColumnSums[opt.id] || 0) *
                                  (mealRates[opt.id] ?? opt.defaultPrice),
                              0
                            ),
                            currencySymbol
                          )}
                        </td>
                        <td />
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>

              {/* Multi-Date Delivery Cards (Mobile) */}
              <div className="mobile-card-list" style={{ padding: 0 }}>
                {weeklyRows.length === 0 ? (
                  <div
                    style={{
                      textAlign: 'center',
                      padding: 20,
                      color: 'var(--text-muted)',
                      fontSize: 13,
                      border: '1px dashed var(--border-strong)',
                      borderRadius: 0,
                    }}
                  >
                    No dates added yet. Tap &ldquo;Add Date&rdquo; or &ldquo;Fill Period Dates&rdquo; above.
                  </div>
                ) : (
                  <>
                    {weeklyRows.map((row, idx) => {
                      const dayAmount = activeOptions.reduce((sum, opt) => {
                        const qty = Math.max(
                          0,
                          Number(row.quantities[opt.id]) || 0
                        );
                        const rate = Math.max(
                          0,
                          Number(mealRates[opt.id] ?? opt.defaultPrice) || 0
                        );
                        return sum + qty * rate;
                      }, 0);

                      return (
                        <div key={row.id} className="mobile-card">
                          <div className="mobile-card-top" style={{ alignItems: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1 }}>
                              <input
                                className="input"
                                type="date"
                                style={{ padding: '6px 8px', fontSize: 13, flex: 1 }}
                                value={row.date}
                                onChange={(e) =>
                                  updateWeeklyRowDate(row.id, e.target.value)
                                }
                              />
                              <span
                                className="badge badge-draft"
                                style={{ flexShrink: 0 }}
                              >
                                {getWeekdayShort(row.date)}
                              </span>
                            </div>
                            <strong
                              className="tabular"
                              style={{ fontSize: 14.5, color: 'var(--accent)' }}
                            >
                              {formatCurrency(dayAmount, currencySymbol)}
                            </strong>
                          </div>

                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(auto-fit, minmax(95px, 1fr))',
                              gap: 8,
                            }}
                          >
                            {activeOptions.map((opt) => (
                              <div key={opt.id} className="field">
                                <label style={{ fontSize: 11.5 }}>
                                  {opt.name} (
                                  {formatCurrency(
                                    mealRates[opt.id] ?? opt.defaultPrice,
                                    currencySymbol
                                  )}
                                  )
                                </label>
                                <input
                                  className="input tabular"
                                  type="number"
                                  min={0}
                                  placeholder="0"
                                  style={{ fontWeight: 700, padding: '6px 8px' }}
                                  value={row.quantities[opt.id] || ''}
                                  onChange={(e) =>
                                    updateWeeklyCellQty(
                                      row.id,
                                      opt.id,
                                      Number(e.target.value)
                                    )
                                  }
                                />
                              </div>
                            ))}
                          </div>

                          <div className="mobile-card-actions">
                            {idx > 0 && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => copyPrevRowToRow(idx)}
                              >
                                <CopyPlus size={13} /> Copy Prev Day
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-danger-ghost btn-sm"
                              onClick={() => removeWeeklyRow(row.id)}
                            >
                              <Trash2 size={13} /> Remove
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    <div
                      className="mobile-card"
                      style={{ background: 'var(--bg-subtle)' }}
                    >
                      <div className="mobile-card-top">
                        <strong style={{ fontSize: 13.5 }}>Weekly Totals</strong>
                        <strong
                          className="tabular"
                          style={{ color: 'var(--accent)', fontSize: 15 }}
                        >
                          {formatCurrency(
                            activeOptions.reduce(
                              (sum, opt) =>
                                sum +
                                (weeklyColumnSums[opt.id] || 0) *
                                  (mealRates[opt.id] ?? opt.defaultPrice),
                              0
                            ),
                            currencySymbol
                          )}
                        </strong>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          gap: 12,
                          flexWrap: 'wrap',
                          fontSize: 12.5,
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {activeOptions.map((opt) => (
                          <span key={opt.id} className="tabular">
                            {opt.name}: <strong>{weeklyColumnSums[opt.id] || 0}</strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Optional Extra Custom Rows */}
              {extraCustomItems.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div
                    style={{
                      fontSize: 12.5,
                      fontWeight: 700,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    Extra / Custom Items
                  </div>
                  {extraCustomItems.map((item) => (
                    <div
                      key={item.id}
                      className="meal-row"
                      style={{ padding: '10px 12px' }}
                    >
                      <div className="form-grid-4" style={{ alignItems: 'end' }}>
                        <div className="field">
                          <label>Item Name</label>
                          <input
                            className="input"
                            value={item.label}
                            onChange={(e) =>
                              updateExtraItem(item.id, { label: e.target.value })
                            }
                          />
                        </div>
                        <div className="field">
                          <label>Date</label>
                          <input
                            className="input"
                            type="date"
                            value={item.deliveryDate || ''}
                            onChange={(e) =>
                              updateExtraItem(item.id, {
                                deliveryDate: e.target.value,
                              })
                            }
                          />
                        </div>
                        <div className="field">
                          <label>Count</label>
                          <input
                            className="input tabular"
                            type="number"
                            min={0}
                            value={item.quantity}
                            onChange={(e) =>
                              updateExtraItem(item.id, {
                                quantity: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                          />
                        </div>
                        <div className="field">
                          <label>Rate ({currencySymbol})</label>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <input
                              className="input tabular"
                              type="number"
                              min={0}
                              step="any"
                              value={item.unitPrice}
                              onChange={(e) =>
                                updateExtraItem(item.id, {
                                  unitPrice: Math.max(
                                    0,
                                    Number(e.target.value) || 0
                                  ),
                                })
                              }
                            />
                            <button
                              type="button"
                              className="btn btn-danger-ghost btn-icon"
                              onClick={() => removeExtraItem(item.id)}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* QUICK SUMMARY MODE */
            <div
              className="card-body"
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={addExtraCustomRow}
                >
                  <Plus size={14} />
                  Add Extra / Custom Row
                </button>
              </div>
              {summaryItems.map((item) => {
                const masterOpt = mealOptions.find(
                  (m) => m.id === item.mealOptionId
                );
                const priceChangedFromDefault =
                  masterOpt && masterOpt.defaultPrice !== item.unitPrice;
                const isCustom = item.mealOptionId === 'custom';
                const sameOptionCount = summaryItems.filter(
                  (i) => i.mealOptionId === item.mealOptionId
                ).length;
                const canRemove = isCustom || sameOptionCount > 1;
                const lineTotal =
                  Math.max(0, Number(item.quantity) || 0) *
                  Math.max(0, Number(item.unitPrice) || 0);

                return (
                  <div
                    key={item.id}
                    className={`meal-row ${item.quantity > 0 ? 'has-qty' : ''}`}
                  >
                    <div className="meal-row-main">
                      <div>
                        {isCustom ? (
                          <input
                            className="input"
                            value={item.label}
                            onChange={(e) =>
                              updateSummaryItem(item.id, {
                                label: e.target.value,
                              })
                            }
                            placeholder="Item name"
                          />
                        ) : (
                          <>
                            <div style={{ fontWeight: 700, fontSize: 15 }}>
                              {item.label}
                            </div>
                            {masterOpt?.description && (
                              <div
                                style={{
                                  fontSize: 12,
                                  color: 'var(--text-muted)',
                                  marginTop: 2,
                                }}
                              >
                                {masterOpt.description}
                              </div>
                            )}
                          </>
                        )}
                      </div>

                      <div>
                        <div
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            color: 'var(--text-muted)',
                            marginBottom: 4,
                          }}
                        >
                          Lunch Count
                        </div>
                        <div className="stepper">
                          <button
                            type="button"
                            onClick={() =>
                              updateSummaryItem(item.id, {
                                quantity: Math.max(0, item.quantity - 1),
                              })
                            }
                          >
                            −
                          </button>
                          <input
                            type="number"
                            min={0}
                            placeholder="0"
                            value={item.quantity || ''}
                            onChange={(e) =>
                              updateSummaryItem(item.id, {
                                quantity: Math.max(
                                  0,
                                  Number(e.target.value) || 0
                                ),
                              })
                            }
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateSummaryItem(item.id, {
                                quantity: item.quantity + 1,
                              })
                            }
                          >
                            +
                          </button>
                        </div>
                      </div>

                      <div>
                        <div
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            color: 'var(--text-muted)',
                            marginBottom: 4,
                          }}
                        >
                          Price ({currencySymbol})
                        </div>
                        <input
                          className="input tabular"
                          type="number"
                          min={0}
                          step="any"
                          value={item.unitPrice}
                          onChange={(e) =>
                            updateSummaryItem(item.id, {
                              unitPrice: Math.max(
                                0,
                                Number(e.target.value) || 0
                              ),
                            })
                          }
                        />
                        {priceChangedFromDefault && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{
                              padding: '2px 0',
                              fontSize: 11,
                              color: 'var(--accent)',
                              marginTop: 2,
                            }}
                            onClick={() =>
                              onUpdateMealOptionPrice(
                                masterOpt.id,
                                item.unitPrice
                              )
                            }
                          >
                            Set as default price
                          </button>
                        )}
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <div
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            color: 'var(--text-muted)',
                            marginBottom: 4,
                          }}
                        >
                          Line Total
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'flex-end',
                            gap: 6,
                          }}
                        >
                          <span
                            className="tabular"
                            style={{ fontWeight: 800, fontSize: 15.5 }}
                          >
                            {formatCurrency(lineTotal, currencySymbol)}
                          </span>
                          {canRemove && (
                            <button
                              type="button"
                              className="btn btn-danger-ghost btn-icon"
                              title="Remove row"
                              onClick={() => removeSummaryRow(item.id)}
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div className="preset-chips">
                        <span
                          style={{
                            fontSize: 11.5,
                            color: 'var(--text-muted)',
                            marginRight: 2,
                          }}
                        >
                          Quick Bulk:
                        </span>
                        {BULK_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            className={`chip ${
                              item.quantity === preset ? 'active' : ''
                            }`}
                            onClick={() =>
                              updateSummaryItem(item.id, { quantity: preset })
                            }
                          >
                            {preset}
                          </button>
                        ))}
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <input
                          className="input"
                          type="date"
                          style={{
                            width: 142,
                            padding: '4px 8px',
                            fontSize: 12,
                          }}
                          value={item.deliveryDate || ''}
                          onChange={(e) =>
                            updateSummaryItem(item.id, {
                              deliveryDate: e.target.value,
                            })
                          }
                          title="Optional delivery date"
                        />
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '4px 8px', fontSize: 11.5 }}
                          onClick={() => duplicateSummaryRow(item)}
                        >
                          <Plus size={12} /> Day
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 3. Customer Order Proof (Internal Only - Not Shown on Bill) */}
        <div className="card" onPaste={handleProofPaste}>
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={17} color="var(--emerald)" />
              <h2>3. Customer Order Proof</h2>
            </div>
            <span
              className="badge badge-draft"
              style={{ fontSize: 11.5 }}
              title="Saved internally in database; never shown on printed/PDF bills"
            >
              Internal Only • Hidden from Bill
            </span>
          </div>

          <div
            className="card-body"
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <div className="form-grid">
              <div className="field">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <label style={{ marginBottom: 0 }}>Customer / Ordered By Name</label>
                  {(selectedOffice?.contactPerson || selectedOffice?.phone) && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ padding: '1px 6px', fontSize: 11.5, color: 'var(--accent)' }}
                      onClick={() => {
                        if (selectedOffice.contactPerson) {
                          setOrderedByName(selectedOffice.contactPerson);
                        }
                        if (selectedOffice.phone) {
                          setOrderedByMobile(selectedOffice.phone);
                        }
                      }}
                    >
                      Use Branch Contact
                    </button>
                  )}
                </div>
                <input
                  className="input"
                  placeholder="e.g. Rahul Sharma / HR Desk"
                  value={orderedByName}
                  onChange={(e) => setOrderedByName(e.target.value)}
                />
              </div>

              <div className="field">
                <label>Customer Mobile Number</label>
                <input
                  className="input mono"
                  type="tel"
                  placeholder="e.g. 9830012345"
                  value={orderedByMobile}
                  onChange={(e) => setOrderedByMobile(e.target.value)}
                />
              </div>
            </div>

            <div>
              <input
                ref={proofFileInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleProofFileChange}
              />

              {orderProofImageDataUrl ? (
                <div
                  style={{
                    border: '1px solid var(--border-strong)',
                    background: 'var(--bg-subtle)',
                    padding: 12,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 14,
                    flexWrap: 'wrap',
                    borderRadius: 0,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <img
                      src={orderProofImageDataUrl}
                      alt="Order confirmation screenshot"
                      style={{
                        width: 72,
                        height: 72,
                        objectFit: 'cover',
                        border: '1px solid var(--border-strong)',
                        background: '#fff',
                      }}
                    />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--emerald)' }}>
                        Order Screenshot Attached
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                        Saved with this bill in MySQL (never printed on customer invoice).
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => proofFileInputRef.current?.click()}
                    >
                      <Upload size={14} /> Replace
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-sm"
                      onClick={() => setOrderProofImageDataUrl(null)}
                    >
                      <X size={14} /> Remove
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  tabIndex={0}
                  onClick={() => proofFileInputRef.current?.click()}
                  style={{
                    border: '1px dashed var(--border-strong)',
                    background: 'var(--bg-subtle)',
                    padding: '16px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                    cursor: 'pointer',
                    borderRadius: 0,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <ImagePlus size={20} color="var(--accent)" />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                        Attach Order Screenshot / Photo (WhatsApp, Call, Message)
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                        Click to upload an image, or press <kbd>Ctrl+V</kbd> here to paste a screenshot. Not shown on the bill.
                      </div>
                    </div>
                  </div>
                  <span className="btn btn-secondary btn-sm">
                    <Upload size={14} /> Choose Image
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: Bill Total, Manual Price Override, Dues & Save */}
      <div className="card builder-summary-sticky">
        <div className="card-header">
          <h2>4. Total Amount &amp; Dues Summary</h2>
          <span className="badge badge-draft tabular" style={{ fontSize: 12 }}>
            {totals.totalTiffinCount} Lunches
          </span>
        </div>

        <div
          className="card-body"
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div
            style={{
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border)',
              borderRadius: 0,
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 13.5,
              }}
            >
              <span style={{ color: 'var(--text-secondary)' }}>
                Items Subtotal ({totals.totalTiffinCount} items)
              </span>
              <strong className="tabular">
                {formatCurrency(totals.subtotal, currencySymbol)}
              </strong>
            </div>

            <div className="form-grid-3" style={{ marginTop: 4 }}>
              <div className="field">
                <label>Delivery ({currencySymbol})</label>
                <input
                  className="input tabular"
                  type="number"
                  min={0}
                  placeholder="0"
                  value={deliveryCharge || ''}
                  onChange={(e) =>
                    setDeliveryCharge(Math.max(0, Number(e.target.value) || 0))
                  }
                />
              </div>
              <div className="field">
                <label>Discount ({currencySymbol})</label>
                <input
                  className="input tabular"
                  type="number"
                  min={0}
                  placeholder="0"
                  value={discountAmount || ''}
                  onChange={(e) =>
                    setDiscountAmount(Math.max(0, Number(e.target.value) || 0))
                  }
                />
              </div>
              <div className="field">
                <label>Tax / GST %</label>
                <input
                  className="input tabular"
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  placeholder="0"
                  value={taxPercent || ''}
                  onChange={(e) =>
                    setTaxPercent(Math.max(0, Number(e.target.value) || 0))
                  }
                />
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 13.5,
                paddingTop: 8,
                borderTop: '1px dashed var(--border-strong)',
              }}
            >
              <span style={{ color: 'var(--text-secondary)' }}>
                Auto-Calculated Total
              </span>
              <strong className="tabular">
                {formatCurrency(totals.computedTotal, currencySymbol)}
              </strong>
            </div>
          </div>

          {/* Split Special Meal & Snacks Toggle (Create Mode) */}
          {!editingBill && (
            <div
              style={{
                border: `1px solid ${splitByCategory ? '#fdba74' : 'var(--border)'}`,
                background: splitByCategory ? '#fff7ed' : '#fff',
                borderRadius: 0,
                padding: 12,
              }}
            >
              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={splitByCategory}
                  onChange={(e) => setSplitByCategory(e.target.checked)}
                  style={{ marginTop: 2 }}
                />
                <span>
                  Separate bills for Special Meal &amp; Snacks
                  <span
                    style={{
                      display: 'block',
                      fontSize: 11.5,
                      fontWeight: 400,
                      color: 'var(--text-secondary)',
                      marginTop: 2,
                    }}
                  >
                    Generates separate invoice numbers for Regular Meal, Special Meal, and Snacks.
                  </span>
                </span>
              </label>

              {plannedBills.length > 1 && (
                <div
                  style={{
                    marginTop: 10,
                    paddingTop: 10,
                    borderTop: '1px dashed #fdba74',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      color: '#9a3412',
                    }}
                  >
                    {plannedBills.length} Separate Bills to Generate:
                  </div>
                  {plannedBills.map((pb) => (
                    <div
                      key={pb.invoiceNumber}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: 12.5,
                        background: '#ffffff',
                        border: '1px solid #fed7aa',
                        padding: '6px 8px',
                      }}
                    >
                      <div>
                        <span className="mono" style={{ fontWeight: 700, color: 'var(--accent)' }}>
                          {pb.invoiceNumber}
                        </span>
                        <span style={{ color: 'var(--text-secondary)', marginLeft: 6 }}>
                          {pb.categoryLabel} ({pb.totals.totalTiffinCount})
                        </span>
                      </div>
                      <strong className="tabular">
                        {formatCurrency(pb.totals.finalTotal, currencySymbol)}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Update Price for Total Amount (Manual Override) */}
          {plannedBills.length === 1 && (
            <div
              style={{
                border: `1px solid ${
                  overrideTotalEnabled ? 'var(--accent-border)' : 'var(--border)'
                }`,
                background: overrideTotalEnabled ? 'var(--accent-soft)' : '#fff',
                borderRadius: 0,
                padding: 12,
              }}
            >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={overrideTotalEnabled}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setOverrideTotalEnabled(checked);
                    if (checked) {
                      setManualTotalValue(totals.computedTotal);
                    }
                  }}
                />
                <Sparkles size={14} color="var(--accent)" />
                Update / Override Total Bill Price
              </label>
              {overrideTotalEnabled && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ padding: '2px 6px', fontSize: 11.5 }}
                  onClick={() => setOverrideTotalEnabled(false)}
                >
                  <RotateCcw size={12} /> Auto
                </button>
              )}
            </div>

            {overrideTotalEnabled && (
              <div className="field" style={{ marginTop: 10 }}>
                <label>Final Bill Total Amount ({currencySymbol})</label>
                <input
                  className="input tabular"
                  type="number"
                  min={0}
                  step="any"
                  style={{ fontWeight: 700, fontSize: 16 }}
                  value={manualTotalValue}
                  onChange={(e) =>
                    setManualTotalValue(
                      Math.max(0, Number(e.target.value) || 0)
                    )
                  }
                />
              </div>
            )}
          </div>
          )}

          {/* Payment & Dues Status */}
          <div className="form-grid">
            <div className="field">
              <label>Bill Status</label>
              <select
                className="select"
                value={status}
                onChange={(e) => setStatus(e.target.value as BillStatus)}
              >
                <option value="sent">Sent / Unpaid (Due)</option>
                <option value="draft">Draft</option>
                <option value="partial">Partially Paid</option>
                <option value="paid">Paid</option>
                <option value="overdue">Overdue</option>
              </select>
            </div>

            <div className="field">
              <label>Amount Paid ({currencySymbol})</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="input tabular"
                  type="number"
                  min={0}
                  step="any"
                  placeholder="0"
                  value={amountPaid || ''}
                  onChange={(e) => {
                    const val = Math.max(0, Number(e.target.value) || 0);
                    setAmountPaid(val);
                    if (val >= totals.finalTotal && totals.finalTotal > 0) {
                      setStatus('paid');
                    } else if (val > 0) {
                      setStatus('partial');
                    } else if (status === 'paid' || status === 'partial') {
                      setStatus('sent');
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  title="Mark full amount paid"
                  onClick={() => {
                    setAmountPaid(totals.finalTotal);
                    setStatus('paid');
                  }}
                >
                  Full
                </button>
              </div>
            </div>
          </div>

          <div className="field">
            <label>Bill Notes / Payment Remarks</label>
            <textarea
              className="textarea"
              rows={2}
              placeholder="e.g. Weekly corporate lunch deliveries, send dues reminder to HR..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {/* Final Grand Total & Balance Due Box */}
          <div
            style={{
              background: '#0f172a',
              color: '#fff',
              borderRadius: 0,
              padding: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 13,
                color: '#cbd5e1',
              }}
            >
              <span>Total Bill Amount</span>
              <strong className="tabular">
                {formatCurrency(totals.finalTotal, currencySymbol)}
              </strong>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                paddingTop: 8,
                borderTop: '1px solid rgba(255,255,255,0.14)',
              }}
            >
              <span style={{ fontSize: 14, fontWeight: 600 }}>Balance Due</span>
              <span
                className="tabular"
                style={{
                  fontSize: 24,
                  fontWeight: 800,
                  color: totals.balanceDue > 0 ? '#fb923c' : '#34d399',
                }}
              >
                {formatCurrency(totals.balanceDue, currencySymbol)}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%', padding: '11px 16px' }}
              disabled={saving}
              onClick={() => handleSave(true)}
            >
              <Eye size={16} />
              {saving
                ? 'Saving...'
                : editingBill
                ? 'Update Bill & Preview Invoice'
                : plannedBills.length > 1
                ? `Generate ${plannedBills.length} Separate Bills & Preview`
                : plannedBills[0]?.category !== 'regular'
                ? `Generate ${plannedBills[0].categoryLabel} Bill & Preview`
                : 'Generate Weekly Bill & Preview'}
            </button>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ flex: 1 }}
                disabled={saving}
                onClick={() => handleSave(false)}
              >
                <Save size={15} />
                {editingBill
                  ? 'Save Changes'
                  : plannedBills.length > 1
                  ? `Save ${plannedBills.length} Bills`
                  : 'Save Bill'}
              </button>
              {editingBill && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={onCancelEdit}
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
