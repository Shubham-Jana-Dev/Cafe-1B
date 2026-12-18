import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Eye,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  Bill,
  BillLineItem,
  BillStatus,
  CorporateOffice,
  MealOption,
} from '../types/pos';
import {
  addDaysToIsoDate,
  calculateBillTotals,
  deriveOfficePrefix,
  formatCurrency,
  formatInvoiceNumber,
  getMonthName,
  getNextSequenceCount,
} from '../utils/invoice';

interface BillBuilderViewProps {
  offices: CorporateOffice[];
  mealOptions: MealOption[];
  existingBills: Bill[];
  editingBill: Bill | null;
  preselectedOfficeId: string | null;
  defaultPaymentTermsDays: number;
  currencySymbol: string;
  onSaveBill: (bill: Bill, openPreviewAfter: boolean) => Promise<void>;
  onCancelEdit: () => void;
  onOpenNewOfficeModal: () => void;
  onUpdateMealOptionPrice: (mealOptionId: string, newPrice: number) => Promise<void>;
}

const BULK_PRESETS = [0, 14, 15, 20, 25, 30];

function buildInitialItems(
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

  // Ensure existing items come first, and any missing active meal option is appended with qty 0 so user can still add it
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

export const BillBuilderView: React.FC<BillBuilderViewProps> = ({
  offices,
  mealOptions,
  existingBills,
  editingBill,
  preselectedOfficeId,
  defaultPaymentTermsDays,
  currencySymbol,
  onSaveBill,
  onCancelEdit,
  onOpenNewOfficeModal,
  onUpdateMealOptionPrice,
}) => {
  const todayIso = new Date().toISOString().slice(0, 10);
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();

  const [officeId, setOfficeId] = useState<string>('');
  const [officePrefix, setOfficePrefix] = useState<string>('OFC');
  const [billMonth, setBillMonth] = useState<number>(currentMonth);
  const [billYear, setBillYear] = useState<number>(currentYear);
  const [sequenceCount, setSequenceCount] = useState<number>(1);
  const [customInvoiceOverride, setCustomInvoiceOverride] = useState(false);
  const [manualInvoiceNumber, setManualInvoiceNumber] = useState('');

  const [issueDate, setIssueDate] = useState(todayIso);
  const [dueDate, setDueDate] = useState(
    addDaysToIsoDate(todayIso, defaultPaymentTermsDays)
  );
  const [periodStart, setPeriodStart] = useState(todayIso);
  const [periodEnd, setPeriodEnd] = useState(todayIso);

  const [items, setItems] = useState<BillLineItem[]>(() =>
    buildInitialItems(mealOptions)
  );
  const [deliveryCharge, setDeliveryCharge] = useState<number>(0);
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [taxPercent, setTaxPercent] = useState<number>(0);
  const [overrideTotalEnabled, setOverrideTotalEnabled] = useState(false);
  const [manualTotalValue, setManualTotalValue] = useState<number>(0);

  const [amountPaid, setAmountPaid] = useState<number>(0);
  const [status, setStatus] = useState<BillStatus>('sent');
  const [notes, setNotes] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Initialize form when editingBill, preselectedOfficeId, or offices list changes
  useEffect(() => {
    if (editingBill) {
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
      setItems(buildInitialItems(mealOptions, editingBill.items));
      setDeliveryCharge(editingBill.deliveryCharge);
      setDiscountAmount(editingBill.discountAmount);
      setTaxPercent(editingBill.taxPercent);
      setOverrideTotalEnabled(editingBill.manualTotalOverride !== null);
      setManualTotalValue(editingBill.manualTotalOverride ?? 0);
      setAmountPaid(editingBill.amountPaid);
      setStatus(editingBill.status);
      setNotes(editingBill.notes);
      setError('');
      return;
    }

    // Create mode
    const targetOffice =
      offices.find((o) => o.id === preselectedOfficeId) || offices[0];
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
    setBillMonth(currentMonth);
    setBillYear(currentYear);
    setCustomInvoiceOverride(false);
    setIssueDate(todayIso);
    setDueDate(addDaysToIsoDate(todayIso, defaultPaymentTermsDays));
    setPeriodStart(todayIso);
    setPeriodEnd(todayIso);
    setItems(buildInitialItems(mealOptions));
    setDeliveryCharge(0);
    setDiscountAmount(0);
    setTaxPercent(0);
    setOverrideTotalEnabled(false);
    setManualTotalValue(0);
    setAmountPaid(0);
    setStatus('sent');
    setNotes('');
    setError('');
  }, [editingBill, preselectedOfficeId]);

  // If a new office was just added and no office was selected yet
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

  const totals = useMemo(() => {
    return calculateBillTotals({
      items,
      deliveryCharge,
      discountAmount,
      taxPercent,
      manualTotalOverride: overrideTotalEnabled ? manualTotalValue : null,
      amountPaid,
    });
  }, [
    items,
    deliveryCharge,
    discountAmount,
    taxPercent,
    overrideTotalEnabled,
    manualTotalValue,
    amountPaid,
  ]);

  const handleOfficeSelect = (nextOfficeId: string) => {
    setOfficeId(nextOfficeId);
    const nextOffice = offices.find((o) => o.id === nextOfficeId);
    if (nextOffice) {
      setOfficePrefix(nextOffice.prefix);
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

  const updateItem = (
    itemId: string,
    patch: Partial<BillLineItem>
  ) => {
    setItems((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, ...patch } : item))
    );
  };

  const addCustomRow = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `li-custom-${crypto.randomUUID().slice(0, 6)}`,
        mealOptionId: 'custom',
        label: 'Extra Tiffin / Custom Item',
        quantity: 14,
        unitPrice: 90,
      },
    ]);
  };

  const removeRow = (itemId: string) => {
    setItems((prev) => prev.filter((item) => item.id !== itemId));
  };

  const handleSave = async (openPreviewAfter: boolean) => {
    if (!selectedOffice) {
      setError('Please select or add a Corporate Office first.');
      return;
    }

    const nonEmptyItems = items.filter((i) => i.quantity > 0);
    if (nonEmptyItems.length === 0 && !overrideTotalEnabled) {
      setError(
        'Please enter a tiffin count (e.g. 14–30) for at least one meal option, or enable manual total override.'
      );
      return;
    }

    setError('');
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const billToSave: Bill = {
        id: editingBill
          ? editingBill.id
          : `bill-${crypto.randomUUID().slice(0, 8)}`,
        officeId: selectedOffice.id,
        officeNameSnapshot: selectedOffice.name,
        officePrefix: deriveOfficePrefix(officePrefix || selectedOffice.prefix),
        billMonth,
        billYear,
        sequenceCount: Math.max(1, Number(sequenceCount) || 1),
        invoiceNumber: computedInvoiceNumber,
        issueDate,
        dueDate,
        periodStart,
        periodEnd,
        items: items.map((i) => ({
          ...i,
          label: i.label.trim() || 'Tiffin Item',
          quantity: Math.max(0, Number(i.quantity) || 0),
          unitPrice: Math.max(0, Number(i.unitPrice) || 0),
        })),
        deliveryCharge: Math.max(0, Number(deliveryCharge) || 0),
        discountAmount: Math.max(0, Number(discountAmount) || 0),
        taxPercent: Math.max(0, Number(taxPercent) || 0),
        manualTotalOverride: overrideTotalEnabled
          ? Math.max(0, Number(manualTotalValue) || 0)
          : null,
        amountPaid: Math.max(0, Number(amountPaid) || 0),
        status,
        notes: notes.trim(),
        createdAt: editingBill ? editingBill.createdAt : now,
        updatedAt: now,
      };
      await onSaveBill(billToSave, openPreviewAfter);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="builder-layout">
      {/* LEFT COLUMN: Office, Invoice Numbering, Meal Counts & Prices */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {error && (
          <div
            style={{
              background: 'var(--rose-soft)',
              color: 'var(--rose)',
              border: '1px solid var(--rose-border)',
              padding: '11px 14px',
              borderRadius: 10,
              fontSize: 13.5,
              fontWeight: 500,
            }}
          >
            {error}
          </div>
        )}

        {/* Corporate Office & Invoice Numbering */}
        <div className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Building2 size={17} color="var(--accent)" />
              <h2>
                {editingBill
                  ? `Editing Bill — ${editingBill.invoiceNumber}`
                  : '1. Corporate Office & Invoice Number'}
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

          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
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
                  borderRadius: 8,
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
              <div className="field">
                <label>Corporate Office *</label>
                <select
                  className="select"
                  value={officeId}
                  onChange={(e) => handleOfficeSelect(e.target.value)}
                >
                  {offices.length === 0 && (
                    <option value="">No offices — click + Add New Office</option>
                  )}
                  {offices.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name} ({o.prefix})
                    </option>
                  ))}
                </select>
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
                      onChange={(e) =>
                        setOfficePrefix(
                          e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
                        )
                      }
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
                        setSequenceCount(Math.max(1, Number(e.target.value) || 1))
                      }
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="form-grid-4">
              <div className="field">
                <label>Delivery Period From</label>
                <input
                  className="input"
                  type="date"
                  value={periodStart}
                  onChange={(e) => setPeriodStart(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Delivery Period To</label>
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

        {/* Bulk Tiffin Counts & Unit Prices */}
        <div className="card">
          <div className="card-header">
            <div>
              <h2>2. Tiffin Options, Bulk Counts & Prices</h2>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={addCustomRow}
            >
              <Plus size={14} />
              Add Extra / Custom Row
            </button>
          </div>

          <div
            className="card-body"
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            {items.map((item) => {
              const masterOpt = mealOptions.find(
                (m) => m.id === item.mealOptionId
              );
              const priceChangedFromDefault =
                masterOpt && masterOpt.defaultPrice !== item.unitPrice;
              const isCustom = item.mealOptionId === 'custom';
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
                            updateItem(item.id, { label: e.target.value })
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

                    {/* Quantity Stepper */}
                    <div>
                      <div
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          color: 'var(--text-muted)',
                          marginBottom: 4,
                        }}
                      >
                        Tiffin Count
                      </div>
                      <div className="stepper">
                        <button
                          type="button"
                          onClick={() =>
                            updateItem(item.id, {
                              quantity: Math.max(0, item.quantity - 1),
                            })
                          }
                        >
                          −
                        </button>
                        <input
                          type="number"
                          min={0}
                          value={item.quantity}
                          onChange={(e) =>
                            updateItem(item.id, {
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
                            updateItem(item.id, {
                              quantity: item.quantity + 1,
                            })
                          }
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* Unit Price */}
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
                          updateItem(item.id, {
                            unitPrice: Math.max(0, Number(e.target.value) || 0),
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

                    {/* Line Total + Delete for custom */}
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
                        {isCustom && (
                          <button
                            type="button"
                            className="btn btn-danger-ghost btn-icon"
                            title="Remove row"
                            onClick={() => removeRow(item.id)}
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Quick bulk preset chips (14-30) */}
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
                            updateItem(item.id, { quantity: preset })
                          }
                        >
                          {preset}
                        </button>
                      ))}
                    </div>

                    {isCustom && (
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input
                          className="input"
                          type="date"
                          style={{ width: 145, padding: '4px 8px', fontSize: 12 }}
                          value={item.deliveryDate || ''}
                          onChange={(e) =>
                            updateItem(item.id, { deliveryDate: e.target.value })
                          }
                          title="Optional delivery date"
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: Bill Total, Manual Price Override, Dues & Save */}
      <div
        className="card"
        style={{ position: 'sticky', top: 88 }}
      >
        <div className="card-header">
          <h2>3. Total Amount & Dues Summary</h2>
          <span
            className="badge badge-draft tabular"
            style={{ fontSize: 12 }}
          >
            {totals.totalTiffinCount} Tiffins
          </span>
        </div>

        <div
          className="card-body"
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          {/* Subtotal breakdown */}
          <div
            style={{
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border)',
              borderRadius: 10,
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
                  value={deliveryCharge}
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
                  value={discountAmount}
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
                  value={taxPercent}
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

          {/* Update Price for Total Amount (Manual Override) */}
          <div
            style={{
              border: `1px solid ${
                overrideTotalEnabled ? 'var(--accent-border)' : 'var(--border)'
              }`,
              background: overrideTotalEnabled ? 'var(--accent-soft)' : '#fff',
              borderRadius: 10,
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
                    setManualTotalValue(Math.max(0, Number(e.target.value) || 0))
                  }
                />
              </div>
            )}
          </div>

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
                  value={amountPaid}
                  onChange={(e) => {
                    const val = Math.max(0, Number(e.target.value) || 0);
                    setAmountPaid(val);
                    if (val >= totals.finalTotal && totals.finalTotal > 0) {
                      setStatus('paid');
                    } else if (val > 0) {
                      setStatus('partial');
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
              placeholder="e.g. Week 2 corporate lunch tiffins, send dues reminder to HR..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {/* Final Grand Total & Balance Due Box */}
          <div
            style={{
              background: '#0f172a',
              color: '#fff',
              borderRadius: 12,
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

          {/* Actions */}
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
                : 'Generate Bill & Preview Invoice'}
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
                {editingBill ? 'Save Changes' : 'Save Bill'}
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
