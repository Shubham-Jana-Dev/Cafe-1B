import React, { useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Printer,
  Wallet,
  X,
} from 'lucide-react';
import { Bill, BusinessSettings, CorporateOffice } from '../types/pos';
import { calculateBillTotals, formatCurrency } from '../utils/invoice';
import { StatusBadge } from './StatusBadge';

interface InvoiceModalProps {
  bill: Bill | null;
  office: CorporateOffice | undefined;
  settings: BusinessSettings;
  onClose: () => void;
  onEdit: (bill: Bill) => void;
  onRecordPayment: (bill: Bill) => void;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  bill,
  office,
  settings,
  onClose,
  onEdit,
  onRecordPayment,
}) => {
  const [copied, setCopied] = useState(false);

  if (!bill) return null;

  const totals = calculateBillTotals(bill);
  const sym = settings.currencySymbol || '₹';
  const activeItems = bill.items.filter(
    (item) => item.quantity > 0 || item.unitPrice > 0
  );

  const buildDuesMessage = () => {
    const itemLines = activeItems
      .filter((i) => i.quantity > 0)
      .map(
        (i) =>
          `• ${i.label}: ${i.quantity} × ${formatCurrency(
            i.unitPrice,
            sym
          )} = ${formatCurrency(i.quantity * i.unitPrice, sym)}`
      )
      .join('\n');

    return [
      `*${settings.businessName}* — Corporate Tiffin Bill`,
      `Office: ${office?.name || bill.officeNameSnapshot}`,
      `Invoice No: *${bill.invoiceNumber}*`,
      `Delivery Period: ${bill.periodStart} to ${bill.periodEnd}`,
      `Total Tiffins: ${totals.totalTiffinCount}`,
      ``,
      itemLines,
      totals.isOverridden
        ? `\nAdjusted Bill Total: *${formatCurrency(totals.finalTotal, sym)}*`
        : `\nTotal Amount: *${formatCurrency(totals.finalTotal, sym)}*`,
      bill.amountPaid > 0
        ? `Paid: ${formatCurrency(bill.amountPaid, sym)}`
        : '',
      `*Balance Due: ${formatCurrency(totals.balanceDue, sym)}*`,
      `Due Date: ${bill.dueDate}`,
      settings.upiId ? `\nPay via UPI: ${settings.upiId}` : '',
      settings.bankDetails ? `Bank: ${settings.bankDetails}` : '',
      `\nThank you! — ${settings.businessName}`,
    ]
      .filter(Boolean)
      .join('\n');
  };

  const handleCopyReminder = async () => {
    try {
      await navigator.clipboard.writeText(buildDuesMessage());
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored if clipboard unavailable
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <h3>Invoice Preview</h3>
            <span className="prefix-pill">{bill.invoiceNumber}</span>
            <StatusBadge status={bill.status} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleCopyReminder}
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? 'Copied Reminder' : 'Copy Dues Message'}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => window.print()}
            >
              <Printer size={15} />
              Print / Save PDF
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={onClose}
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-body" style={{ background: '#f1f5f9' }}>
          <div className="invoice-sheet">
            <div className="invoice-sheet-header">
              <div>
                <div
                  style={{
                    fontSize: 22,
                    fontWeight: 800,
                    letterSpacing: '-0.02em',
                    color: '#0f172a',
                  }}
                >
                  {settings.businessName}
                </div>
                <div style={{ fontSize: 13, color: '#475569', marginTop: 2 }}>
                  {settings.tagline}
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: '#64748b',
                    marginTop: 8,
                    lineHeight: 1.5,
                  }}
                >
                  {settings.address}
                  <br />
                  {settings.phone && <span>Phone: {settings.phone} • </span>}
                  {settings.email && <span>{settings.email}</span>}
                  {settings.gstin && (
                    <>
                      <br />
                      <span>GSTIN: {settings.gstin}</span>
                    </>
                  )}
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    color: '#ea580c',
                  }}
                >
                  Corporate Tiffin Dues Invoice
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 22,
                    fontWeight: 800,
                    marginTop: 4,
                    color: '#0f172a',
                  }}
                >
                  {bill.invoiceNumber}
                </div>
                <div
                  style={{
                    fontSize: 12.5,
                    color: '#475569',
                    marginTop: 8,
                    lineHeight: 1.6,
                  }}
                >
                  <div>
                    Issue Date: <strong>{bill.issueDate}</strong>
                  </div>
                  <div>
                    Due Date: <strong>{bill.dueDate}</strong>
                  </div>
                  <div>
                    Period:{' '}
                    <strong>
                      {bill.periodStart} to {bill.periodEnd}
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="invoice-sheet-parties">
              <div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    color: '#64748b',
                    marginBottom: 4,
                  }}
                >
                  Bill To (Corporate Office)
                </div>
                <div style={{ fontSize: 16, fontWeight: 700 }}>
                  {office?.name || bill.officeNameSnapshot}
                </div>
                {office?.contactPerson && (
                  <div style={{ fontSize: 13, color: '#334155', marginTop: 2 }}>
                    Attn: {office.contactPerson}
                  </div>
                )}
                {office?.address && (
                  <div style={{ fontSize: 12.5, color: '#475569', marginTop: 3 }}>
                    {office.address}
                  </div>
                )}
                <div style={{ fontSize: 12.5, color: '#475569', marginTop: 3 }}>
                  {office?.phone && <span>{office.phone}</span>}
                  {office?.phone && office?.email && <span> • </span>}
                  {office?.email && <span>{office.email}</span>}
                </div>
                {office?.gstin && (
                  <div
                    className="mono"
                    style={{ fontSize: 12, color: '#475569', marginTop: 3 }}
                  >
                    GSTIN: {office.gstin}
                  </div>
                )}
              </div>

              <div style={{ textAlign: 'right' }}>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    color: '#64748b',
                    marginBottom: 4,
                  }}
                >
                  Summary
                </div>
                <div style={{ fontSize: 13, color: '#334155' }}>
                  Total Tiffins Delivered:{' '}
                  <strong className="tabular">{totals.totalTiffinCount}</strong>
                </div>
                <div style={{ fontSize: 13, color: '#334155', marginTop: 4 }}>
                  Bill Sequence:{' '}
                  <strong className="mono">
                    #{String(bill.sequenceCount).padStart(2, '0')}
                  </strong>
                </div>
                <div
                  style={{
                    marginTop: 8,
                    fontSize: 18,
                    fontWeight: 800,
                    color: totals.balanceDue > 0 ? '#e11d48' : '#059669',
                  }}
                  className="tabular"
                >
                  Balance Due: {formatCurrency(totals.balanceDue, sym)}
                </div>
              </div>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Tiffin / Meal Option</th>
                    <th className="text-right">Count (Qty)</th>
                    <th className="text-right">Unit Price</th>
                    <th className="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {activeItems.map((item, idx) => (
                    <tr key={item.id}>
                      <td className="tabular">{idx + 1}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{item.label}</div>
                        {(item.deliveryDate || item.notes) && (
                          <div style={{ fontSize: 12, color: '#64748b' }}>
                            {[item.deliveryDate, item.notes]
                              .filter(Boolean)
                              .join(' • ')}
                          </div>
                        )}
                      </td>
                      <td className="text-right tabular" style={{ fontWeight: 600 }}>
                        {item.quantity}
                      </td>
                      <td className="text-right tabular">
                        {formatCurrency(item.unitPrice, sym)}
                      </td>
                      <td className="text-right tabular" style={{ fontWeight: 700 }}>
                        {formatCurrency(item.quantity * item.unitPrice, sym)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="invoice-totals-box">
              <div className="invoice-totals-row">
                <span>Items Subtotal ({totals.totalTiffinCount} items)</span>
                <span className="tabular">
                  {formatCurrency(totals.subtotal, sym)}
                </span>
              </div>
              {bill.deliveryCharge > 0 && (
                <div className="invoice-totals-row">
                  <span>Courier / Delivery Charge</span>
                  <span className="tabular">
                    +{formatCurrency(bill.deliveryCharge, sym)}
                  </span>
                </div>
              )}
              {bill.discountAmount > 0 && (
                <div className="invoice-totals-row" style={{ color: '#059669' }}>
                  <span>Discount</span>
                  <span className="tabular">
                    -{formatCurrency(bill.discountAmount, sym)}
                  </span>
                </div>
              )}
              {bill.taxPercent > 0 && (
                <div className="invoice-totals-row">
                  <span>Tax ({bill.taxPercent}%)</span>
                  <span className="tabular">
                    +{formatCurrency(totals.taxAmount, sym)}
                  </span>
                </div>
              )}
              {totals.isOverridden && (
                <div className="invoice-totals-row" style={{ color: '#d97706' }}>
                  <span>Manual Price Adjustment</span>
                  <span className="tabular">
                    {formatCurrency(totals.finalTotal - totals.computedTotal, sym)}
                  </span>
                </div>
              )}
              <div className="invoice-totals-row invoice-totals-grand">
                <span>Grand Total</span>
                <span className="tabular">
                  {formatCurrency(totals.finalTotal, sym)}
                </span>
              </div>
              <div className="invoice-totals-row" style={{ color: '#059669' }}>
                <span>Amount Paid</span>
                <span className="tabular">
                  -{formatCurrency(bill.amountPaid, sym)}
                </span>
              </div>
              <div
                className="invoice-totals-row"
                style={{
                  borderTop: '1px dashed #cbd5e1',
                  paddingTop: 8,
                  fontSize: 16,
                  fontWeight: 800,
                  color: totals.balanceDue > 0 ? '#e11d48' : '#059669',
                }}
              >
                <span>Net Balance Due</span>
                <span className="tabular">
                  {formatCurrency(totals.balanceDue, sym)}
                </span>
              </div>
            </div>

            <div
              style={{
                marginTop: 26,
                paddingTop: 16,
                borderTop: '1px solid #e2e8f0',
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 20,
                fontSize: 12.5,
                color: '#475569',
              }}
            >
              <div>
                <div
                  style={{
                    fontWeight: 700,
                    color: '#0f172a',
                    marginBottom: 4,
                  }}
                >
                  Payment Details
                </div>
                {settings.upiId && (
                  <div>
                    UPI ID: <strong className="mono">{settings.upiId}</strong>
                  </div>
                )}
                {settings.bankDetails && (
                  <div style={{ marginTop: 2 }}>{settings.bankDetails}</div>
                )}
              </div>
              <div>
                <div
                  style={{
                    fontWeight: 700,
                    color: '#0f172a',
                    marginBottom: 4,
                  }}
                >
                  Notes & Terms
                </div>
                <div>{bill.notes || settings.invoiceFooterNote}</div>
              </div>
            </div>
          </div>
        </div>

        <div className="modal-footer no-print">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              onClose();
              onEdit(bill);
            }}
          >
            <Edit3 size={15} />
            Edit Bill
          </button>
          {totals.balanceDue > 0 && (
            <button
              type="button"
              className="btn btn-secondary"
              style={{ color: 'var(--emerald)', borderColor: 'var(--emerald-border)' }}
              onClick={() => {
                onClose();
                onRecordPayment(bill);
              }}
            >
              <Wallet size={15} />
              Record Payment
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
