import React, { useEffect, useState } from 'react';
import { Wallet, X } from 'lucide-react';
import { Bill, BillStatus } from '../types/pos';
import { calculateBillTotals, formatCurrency } from '../utils/invoice';

interface PaymentModalProps {
  bill: Bill | null;
  currencySymbol: string;
  onClose: () => void;
  onSavePayment: (
    bill: Bill,
    newAmountPaid: number,
    newStatus: BillStatus,
    noteAppend?: string
  ) => Promise<void>;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  bill,
  currencySymbol,
  onClose,
  onSavePayment,
}) => {
  const [amountPaid, setAmountPaid] = useState(0);
  const [paymentAdd, setPaymentAdd] = useState(0);
  const [mode, setMode] = useState<'add' | 'set'>('add');
  const [status, setStatus] = useState<BillStatus>('paid');
  const [saving, setSaving] = useState(false);

  const totals = bill ? calculateBillTotals(bill) : null;

  useEffect(() => {
    if (!bill || !totals) return;
    setMode('add');
    setPaymentAdd(totals.balanceDue);
    setAmountPaid(bill.amountPaid);
    setStatus(totals.balanceDue <= 0 ? 'paid' : 'paid');
  }, [bill]);

  if (!bill || !totals) return null;

  const effectivePaid =
    mode === 'add'
      ? Math.max(0, bill.amountPaid + (Number(paymentAdd) || 0))
      : Math.max(0, Number(amountPaid) || 0);

  const projectedBalance = Math.max(0, totals.finalTotal - effectivePaid);

  const autoSuggestStatus = (paidVal: number): BillStatus => {
    if (paidVal >= totals.finalTotal && totals.finalTotal > 0) return 'paid';
    if (paidVal > 0) return 'partial';
    return bill.status === 'paid' ? 'sent' : bill.status;
  };

  const handleAddChange = (val: number) => {
    setPaymentAdd(val);
    const nextPaid = Math.max(0, bill.amountPaid + (Number(val) || 0));
    setStatus(autoSuggestStatus(nextPaid));
  };

  const handleSetChange = (val: number) => {
    setAmountPaid(val);
    setStatus(autoSuggestStatus(Math.max(0, Number(val) || 0)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSavePayment(bill, effectivePaid, status);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: 460 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Wallet size={18} color="var(--emerald)" />
            <h3>Record Payment / Update Dues</h3>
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
            <div
              style={{
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border)',
                borderRadius: 10,
                padding: 14,
                marginBottom: 16,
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
                  {bill.invoiceNumber}
                </span>
                <span style={{ fontWeight: 600 }}>
                  {bill.officeNameSnapshot}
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
                  {formatCurrency(bill.amountPaid, currencySymbol)}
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
                + Add Payment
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
                <label>Payment Received Now ({currencySymbol})</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="input tabular"
                    type="number"
                    min={0}
                    step="any"
                    value={paymentAdd}
                    onChange={(e) => handleAddChange(Number(e.target.value))}
                  />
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
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="input tabular"
                    type="number"
                    min={0}
                    step="any"
                    value={amountPaid}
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

            <div className="field" style={{ marginBottom: 14 }}>
              <label>Bill Status</label>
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

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '10px 12px',
                borderRadius: 8,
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
              <span>Remaining Due After Save:</span>
              <strong className="tabular">
                {formatCurrency(projectedBalance, currencySymbol)}
              </strong>
            </div>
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
              {saving ? 'Saving...' : 'Save Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
