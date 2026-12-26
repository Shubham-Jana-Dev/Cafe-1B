import React, { useEffect, useMemo, useState } from 'react';
import { Wallet, X } from 'lucide-react';
import {
  Bill,
  BillStatus,
  PaymentMode,
  PaymentTransaction,
  PaymentType,
} from '../types/pos';
import {
  calculateBillTotals,
  formatCurrency,
  formatDisplayDate,
  getLocalTodayIso,
} from '../utils/invoice';

interface PaymentModalProps {
  isOpen: boolean;
  bill: Bill | null;
  bills: Bill[];
  transactions: PaymentTransaction[];
  currencySymbol: string;
  onClose: () => void;
  onSaveTransaction: (
    tx: PaymentTransaction,
    overrideBillPaid?: number,
    overrideBillStatus?: BillStatus
  ) => Promise<void>;
  onUpdateStatusOnly?: (
    bill: Bill,
    amountPaid: number,
    status: BillStatus
  ) => Promise<void>;
}

const PAYMENT_MODES: PaymentMode[] = [
  'UPI',
  'Bank Transfer',
  'Cash',
  'Cheque',
  'Card',
  'Adjustment',
];

export const PaymentModal: React.FC<PaymentModalProps> = ({
  isOpen,
  bill,
  bills = [],
  transactions = [],
  currencySymbol,
  onClose,
  onSaveTransaction,
  onUpdateStatusOnly,
}) => {
  const [selectedBillId, setSelectedBillId] = useState<string>('');
  const [amountPaid, setAmountPaid] = useState(0);
  const [paymentAdd, setPaymentAdd] = useState(0);
  const [mode, setMode] = useState<'add' | 'set'>('add');
  const [status, setStatus] = useState<BillStatus>('paid');
  const [paymentDate, setPaymentDate] = useState(getLocalTodayIso());
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const selectableBills = useMemo(() => {
    const safeBills = Array.isArray(bills) ? bills : [];
    return [...safeBills].sort((a, b) => {
      const aDue = calculateBillTotals(a).balanceDue > 0 ? 0 : 1;
      const bDue = calculateBillTotals(b).balanceDue > 0 ? 0 : 1;
      if (aDue !== bDue) return aDue - bDue;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [bills]);

  const activeBill = useMemo(() => {
    if (bill) return bill;
    return (
      selectableBills.find((b) => b.id === selectedBillId) ||
      selectableBills[0] ||
      null
    );
  }, [bill, selectableBills, selectedBillId]);

  const totals = activeBill ? calculateBillTotals(activeBill) : null;

  const billHistory = useMemo(() => {
    if (!activeBill || !Array.isArray(transactions)) return [];
    return transactions.filter((t) => t.billId === activeBill.id);
  }, [transactions, activeBill]);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    const target =
      bill ||
      selectableBills.find((b) => calculateBillTotals(b).balanceDue > 0) ||
      selectableBills[0] ||
      null;
    if (target) {
      setSelectedBillId(target.id);
      const t = calculateBillTotals(target);
      setMode('add');
      setPaymentAdd(t.balanceDue);
      setAmountPaid(target.amountPaid);
      setStatus(t.balanceDue <= 0 ? 'paid' : 'paid');
    }
    setPaymentDate(getLocalTodayIso());
    setPaymentMode('UPI');
    setReferenceNo('');
    setNotes('');
  }, [isOpen, bill]);

  if (!isOpen) return null;

  const handleBillSwitch = (nextId: string) => {
    setSelectedBillId(nextId);
    const nextBill = selectableBills.find((b) => b.id === nextId);
    if (nextBill) {
      const t = calculateBillTotals(nextBill);
      setPaymentAdd(t.balanceDue);
      setAmountPaid(nextBill.amountPaid);
      setStatus(t.balanceDue <= 0 ? 'paid' : 'paid');
    }
  };

  if (!activeBill || !totals) {
    return (
      <div className="modal-backdrop no-print" onClick={onClose}>
        <div
          className="modal-card"
          style={{ maxWidth: 440 }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-header">
            <h3>Record Payment</h3>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={onClose}
            >
              <X size={18} />
            </button>
          </div>
          <div className="modal-body" style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
            No bills exist yet. Generate a corporate bill first to record payments.
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-primary" onClick={onClose}>
              OK
            </button>
          </div>
        </div>
      </div>
    );
  }

  const txAmount =
    mode === 'add'
      ? Math.max(0, Number(paymentAdd) || 0)
      : Math.max(0, Number(amountPaid) || 0) - activeBill.amountPaid;

  const effectivePaid =
    mode === 'add'
      ? Math.max(0, activeBill.amountPaid + txAmount)
      : Math.max(0, Number(amountPaid) || 0);

  const projectedBalance = Math.max(0, totals.finalTotal - effectivePaid);

  const autoSuggestStatus = (paidVal: number): BillStatus => {
    if (paidVal >= totals.finalTotal && totals.finalTotal > 0) return 'paid';
    if (paidVal > 0) return 'partial';
    return activeBill.status === 'paid' ? 'sent' : activeBill.status;
  };

  const handleAddChange = (val: number) => {
    const clean = Math.max(0, Number(val) || 0);
    setPaymentAdd(clean);
    setStatus(autoSuggestStatus(activeBill.amountPaid + clean));
  };

  const handleSetChange = (val: number) => {
    const clean = Math.max(0, Number(val) || 0);
    setAmountPaid(clean);
    setStatus(autoSuggestStatus(clean));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'add' && txAmount <= 0) {
      setError('Please enter a payment amount greater than 0.');
      return;
    }

    let paymentType: PaymentType = 'part';
    if (mode === 'set' && txAmount < 0) {
      paymentType = 'adjustment';
    } else if (projectedBalance === 0 && totals.finalTotal > 0) {
      paymentType = 'full';
    } else if (activeBill.amountPaid + txAmount > totals.finalTotal) {
      paymentType = 'advance';
    }

    setError('');
    setSaving(true);
    try {
      if (mode === 'set' && txAmount === 0 && onUpdateStatusOnly) {
        await onUpdateStatusOnly(activeBill, effectivePaid, status);
        onClose();
        return;
      }

      const now = new Date().toISOString();
      const tx: PaymentTransaction = {
        id: `tx-${crypto.randomUUID().slice(0, 8)}`,
        billId: activeBill.id,
        officeId: activeBill.officeId,
        invoiceNumber: activeBill.invoiceNumber,
        groupName: activeBill.groupNameSnapshot || '',
        officeName: activeBill.officeNameSnapshot,
        amount: txAmount,
        paymentDate: paymentDate || getLocalTodayIso(),
        paymentMode,
        referenceNo: referenceNo.trim(),
        paymentType,
        notes: notes.trim(),
        createdAt: now,
      };
      await onSaveTransaction(tx, effectivePaid, status);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to save payment.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: 520 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Wallet size={18} color="var(--emerald)" />
            <h3>Record Payment / Part Payment</h3>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'contents' }}>
          <div className="modal-body">
            {error && (
              <div
                style={{
                  background: 'var(--rose-soft)',
                  color: 'var(--rose)',
                  border: '1px solid var(--rose-border)',
                  padding: '9px 12px',
                  fontSize: 13,
                  marginBottom: 12,
                }}
              >
                {error}
              </div>
            )}

            {!bill && (
              <div className="field" style={{ marginBottom: 14 }}>
                <label>Select Bill / Invoice *</label>
                <select
                  className="select"
                  value={activeBill.id}
                  onChange={(e) => handleBillSwitch(e.target.value)}
                >
                  {selectableBills.map((b) => {
                    const bt = calculateBillTotals(b);
                    return (
                      <option key={b.id} value={b.id}>
                        {b.invoiceNumber} — {b.officeNameSnapshot} (Due:{' '}
                        {formatCurrency(bt.balanceDue, currencySymbol)})
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            <div
              style={{
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border)',
                borderRadius: 0,
                padding: 14,
                marginBottom: 14,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: 6,
                }}
              >
                <span className="mono" style={{ fontWeight: 700 }}>
                  {activeBill.invoiceNumber}
                </span>
                <span style={{ fontWeight: 600 }}>
                  {activeBill.officeNameSnapshot}
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 13,
                  color: 'var(--text-secondary)',
                }}
              >
                <span>Bill Total:</span>
                <strong className="tabular">
                  {formatCurrency(totals.finalTotal, currencySymbol)}
                </strong>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 13,
                  color: 'var(--text-secondary)',
                  marginTop: 4,
                }}
              >
                <span>Already Paid:</span>
                <strong className="tabular">
                  {formatCurrency(activeBill.amountPaid, currencySymbol)}
                </strong>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 14,
                  color: 'var(--rose)',
                  marginTop: 6,
                  paddingTop: 6,
                  borderTop: '1px dashed var(--border-strong)',
                }}
              >
                <span>Current Balance Due:</span>
                <strong className="tabular">
                  {formatCurrency(totals.balanceDue, currencySymbol)}
                </strong>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
              <button
                type="button"
                className={`btn btn-sm ${
                  mode === 'add' ? 'btn-primary' : 'btn-secondary'
                }`}
                onClick={() => setMode('add')}
              >
                + Add Part / Full Payment
              </button>
              <button
                type="button"
                className={`btn btn-sm ${
                  mode === 'set' ? 'btn-primary' : 'btn-secondary'
                }`}
                onClick={() => setMode('set')}
              >
                Set Total Paid
              </button>
            </div>

            {mode === 'add' ? (
              <div className="field" style={{ marginBottom: 14 }}>
                <label>Payment Received Now ({currencySymbol}) *</label>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <input
                    className="input tabular"
                    style={{ flex: 1, minWidth: 130, fontWeight: 700 }}
                    type="number"
                    min={0}
                    step="any"
                    placeholder="0"
                    value={paymentAdd || ''}
                    onChange={(e) => handleAddChange(Number(e.target.value))}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      handleAddChange(Math.round(totals.balanceDue / 2))
                    }
                  >
                    50% Part
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleAddChange(totals.balanceDue)}
                  >
                    Full Due
                  </button>
                </div>
              </div>
            ) : (
              <div className="field" style={{ marginBottom: 14 }}>
                <label>Total Paid Amount ({currencySymbol})</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="input tabular"
                    type="number"
                    min={0}
                    step="any"
                    placeholder="0"
                    value={amountPaid || ''}
                    onChange={(e) => handleSetChange(Number(e.target.value))}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleSetChange(totals.finalTotal)}
                  >
                    Full Total
                  </button>
                </div>
              </div>
            )}

            <div className="form-grid" style={{ marginBottom: 12 }}>
              <div className="field">
                <label>Payment Date</label>
                <input
                  className="input"
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Payment Mode</label>
                <select
                  className="select"
                  value={paymentMode}
                  onChange={(e) =>
                    setPaymentMode(e.target.value as PaymentMode)
                  }
                >
                  {PAYMENT_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Reference / UTR / Cheque No.</label>
                <input
                  className="input mono"
                  placeholder="Optional UTR / Ref #"
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Bill Status After Save</label>
                <select
                  className="select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as BillStatus)}
                >
                  <option value="paid">Paid</option>
                  <option value="partial">Partially Paid</option>
                  <option value="sent">Sent / Due</option>
                  <option value="overdue">Overdue</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
            </div>

            <div className="field" style={{ marginBottom: 14 }}>
              <label>Payment Notes</label>
              <input
                className="input"
                placeholder="e.g. 1st part payment received via GPay / NEFT..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '10px 12px',
                borderRadius: 0,
                background:
                  projectedBalance === 0
                    ? 'var(--emerald-soft)'
                    : 'var(--amber-soft)',
                border: `1px solid ${
                  projectedBalance === 0
                    ? 'var(--emerald-border)'
                    : 'var(--amber-border)'
                }`,
                fontSize: 13.5,
              }}
            >
              <span>
                Remaining Due After Save (
                <strong>
                  {projectedBalance === 0 && totals.finalTotal > 0
                    ? 'Full Settlement'
                    : 'Part Payment'}
                </strong>
                ):
              </span>
              <strong className="tabular">
                {formatCurrency(projectedBalance, currencySymbol)}
              </strong>
            </div>

            {billHistory.length > 0 && (
              <div style={{ marginTop: 14 }}>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: 'var(--text-secondary)',
                    marginBottom: 6,
                  }}
                >
                  Previous Payments on {activeBill.invoiceNumber} (
                  {billHistory.length})
                </div>
                <div
                  style={{
                    border: '1px solid var(--border)',
                    background: 'var(--bg-subtle)',
                    maxHeight: 120,
                    overflowY: 'auto',
                  }}
                >
                  {billHistory.map((tx) => (
                    <div
                      key={tx.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '6px 10px',
                        borderBottom: '1px solid var(--border)',
                        fontSize: 12,
                      }}
                    >
                      <span>
                        <strong>{formatDisplayDate(tx.paymentDate)}</strong> •{' '}
                        {tx.paymentMode}
                        {tx.referenceNo ? ` (${tx.referenceNo})` : ''}
                      </span>
                      <strong
                        className="tabular"
                        style={{ color: 'var(--emerald)' }}
                      >
                        {formatCurrency(tx.amount, currencySymbol)}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Payment Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
