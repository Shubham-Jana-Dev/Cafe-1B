import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  FileSpreadsheet,
  Printer,
  Wallet,
  X,
} from 'lucide-react';
import {
  Bill,
  BusinessSettings,
  CorporateOffice,
  PaymentTransaction,
} from '../types/pos';
import {
  calculateBillTotals,
  formatCurrency,
  formatDisplayDate,
  numberToIndianWords,
} from '../utils/invoice';
import { exportSingleInvoiceExcel } from '../utils/excelExport';
import { StatusBadge } from './StatusBadge';
import { CafeLogo } from './CafeLogo';
import cafeStampImg from '../assets/cafe-1b-stamp.png';
import proprietorSigImg from '../assets/proprietor-signature.png';

interface InvoiceModalProps {
  bill: Bill | null;
  office: CorporateOffice | undefined;
  transactions?: PaymentTransaction[];
  settings: BusinessSettings;
  onClose: () => void;
  onEdit: (bill: Bill) => void;
  onRecordPayment: (bill: Bill) => void;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  bill,
  office,
  transactions = [],
  settings,
  onClose,
  onEdit,
  onRecordPayment,
}) => {
  const [copied, setCopied] = useState(false);
  const [showStamp, setShowStamp] = useState(
    settings.showStampOnBills !== false
  );
  const [showSignature, setShowSignature] = useState(
    settings.showSignatureOnBills !== false
  );

  useEffect(() => {
    setShowStamp(settings.showStampOnBills !== false);
    setShowSignature(settings.showSignatureOnBills !== false);
  }, [bill?.id, settings.showStampOnBills, settings.showSignatureOnBills]);

  if (!bill) return null;

  const stampSrc = settings.customStampDataUrl || cafeStampImg;
  const sigSrc = settings.customSignatureDataUrl || proprietorSigImg;

  const totals = calculateBillTotals(bill);
  const sym = settings.currencySymbol || '₹';
  const activeItems = [...bill.items]
    .filter((item) => item.quantity > 0)
    .sort((a, b) =>
      (a.deliveryDate || '').localeCompare(b.deliveryDate || '')
    );
  const hasAnyDeliveryDate = activeItems.some((item) =>
    Boolean(item.deliveryDate)
  );

  const buildDuesMessage = () => {
    const itemLines = activeItems
      .filter((i) => i.quantity > 0)
      .map((i) => {
        const prefix = i.deliveryDate
          ? `${formatDisplayDate(i.deliveryDate)} — `
          : '';
        return `• ${prefix}${i.label}: ${i.quantity} × ${formatCurrency(
          i.unitPrice,
          sym
        )} = ${formatCurrency(i.quantity * i.unitPrice, sym)}`;
      })
      .join('\n');

    return [
      `*${settings.businessName}* — Corporate Tiffin Bill`,
      `Office: ${office?.name || bill.officeNameSnapshot}`,
      `Invoice No: *${bill.invoiceNumber}*`,
      `Delivery Period: ${formatDisplayDate(bill.periodStart)} to ${formatDisplayDate(bill.periodEnd)}`,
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
      `Due Date: ${formatDisplayDate(bill.dueDate)}`,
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
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 12.5,
                fontWeight: 600,
                color: 'var(--text-secondary)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={showStamp}
                onChange={(e) => setShowStamp(e.target.checked)}
              />
              Stamp
            </label>
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 12.5,
                fontWeight: 600,
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                marginRight: 4,
              }}
            >
              <input
                type="checkbox"
                checked={showSignature}
                onChange={(e) => setShowSignature(e.target.checked)}
              />
              Signature
            </label>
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
              className="btn btn-secondary btn-sm"
              onClick={() =>
                exportSingleInvoiceExcel({
                  bill,
                  office,
                  settings,
                })
              }
            >
              <FileSpreadsheet size={15} />
              Excel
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
            <div
              style={{
                height: 6,
                borderRadius: 0,
                background: 'linear-gradient(90deg, #f59e0b 0%, #fbbf24 60%, #ea580c 100%)',
                marginBottom: 16,
              }}
            />
            <div className="invoice-sheet-header">
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                <div
                  style={{
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: 0,
                    padding: '6px 8px',
                    flexShrink: 0,
                  }}
                >
                  <CafeLogo height={54} />
                </div>
                <div>
                  <div
                    style={{
                      fontSize: 23,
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
                      lineHeight: 1.55,
                    }}
                  >
                    {settings.address}
                    <br />
                    {settings.phone && <span>Phone: {settings.phone}</span>}
                    {settings.phone && settings.email && <span> • </span>}
                    {settings.email && <span>{settings.email}</span>}
                    {(settings.pan || settings.gstin) && (
                      <>
                        <br />
                        {settings.pan && (
                          <span>
                            PAN NO: <strong className="mono">{settings.pan}</strong>
                          </span>
                        )}
                        {settings.pan && settings.gstin && <span> • </span>}
                        {settings.gstin && (
                          <span>
                            GSTIN NO:{' '}
                            <strong className="mono">{settings.gstin}</strong>
                          </span>
                        )}
                      </>
                    )}
                  </div>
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
                    Issue Date: <strong>{formatDisplayDate(bill.issueDate)}</strong>
                  </div>
                  <div>
                    Due Date: <strong>{formatDisplayDate(bill.dueDate)}</strong>
                  </div>
                  <div>
                    Period:{' '}
                    <strong>
                      {formatDisplayDate(bill.periodStart)} to{' '}
                      {formatDisplayDate(bill.periodEnd)}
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
                  Bill To (Party &amp; Branch)
                </div>
                <div style={{ fontSize: 15.5, fontWeight: 700 }}>
                  {office?.companyName ||
                    bill.companyNameSnapshot ||
                    office?.name ||
                    bill.officeNameSnapshot}
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 600, color: '#0f172a', marginTop: 2 }}>
                  Branch: {office?.name || bill.officeNameSnapshot}
                  {(office?.groupName || bill.groupNameSnapshot) && (
                    <span style={{ color: '#ea580c', fontWeight: 600 }}>
                      {' '}
                      ({office?.groupName || bill.groupNameSnapshot})
                    </span>
                  )}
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
                    {hasAnyDeliveryDate && <th>Date</th>}
                    <th>Tiffin / Meal Option</th>
                    <th className="text-right">Count (Qty)</th>
                    <th className="text-right">Unit Price</th>
                    <th className="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {activeItems.length === 0 ? (
                    <tr>
                      <td className="tabular">1</td>
                      {hasAnyDeliveryDate && <td>—</td>}
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          Consolidated / Adjusted Corporate Tiffin Bill
                        </div>
                      </td>
                      <td className="text-right tabular">—</td>
                      <td className="text-right tabular">—</td>
                      <td className="text-right tabular" style={{ fontWeight: 700 }}>
                        {formatCurrency(totals.finalTotal, sym)}
                      </td>
                    </tr>
                  ) : (
                    activeItems.map((item, idx) => (
                      <tr key={item.id}>
                        <td className="tabular">{idx + 1}</td>
                        {hasAnyDeliveryDate && (
                          <td className="tabular" style={{ whiteSpace: 'nowrap', color: '#334155', fontWeight: 500 }}>
                            {item.deliveryDate
                              ? formatDisplayDate(item.deliveryDate)
                              : '—'}
                          </td>
                        )}
                        <td>
                          <div style={{ fontWeight: 600 }}>{item.label}</div>
                          {item.notes && (
                            <div style={{ fontSize: 12, color: '#64748b' }}>
                              {item.notes}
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
                    ))
                  )}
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
              className="invoice-words-bar"
              style={{
                marginTop: 14,
                padding: '8px 12px',
                borderRadius: 0,
                background: '#f0fdf4',
                border: '1px solid #dcfce7',
                fontSize: 12.5,
                color: '#1e293b',
              }}
            >
              <span style={{ color: '#475569', fontWeight: 600 }}>
                Total Amount ({sym} - In Words):{' '}
              </span>
              <strong style={{ letterSpacing: '0.01em' }}>
                {numberToIndianWords(totals.finalTotal)}
              </strong>
            </div>

            <div
              className="invoice-footer-grid"
              style={{
                marginTop: 18,
                paddingTop: 14,
                borderTop: '1px solid #e2e8f0',
                display: 'grid',
                gridTemplateColumns: '1.25fr 0.75fr',
                gap: 20,
                fontSize: 12.5,
                color: '#475569',
                alignItems: 'end',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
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
                  {transactions.length > 0 && (
                    <div>
                      <div
                        style={{
                          fontWeight: 700,
                          color: '#0f172a',
                          marginBottom: 4,
                        }}
                      >
                        Payments / Part Payments Received
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        {transactions.map((tx) => (
                          <div key={tx.id} className="tabular">
                            • {formatDisplayDate(tx.paymentDate)} —{' '}
                            <strong>{formatCurrency(tx.amount, sym)}</strong>{' '}
                            ({tx.paymentMode}
                            {tx.referenceNo ? `, ${tx.referenceNo}` : ''})
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
              </div>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-end',
                  justifyContent: 'flex-end',
                }}
              >
                {showStamp ? (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                    <div className="invoice-stamp-box">
                      <img
                        src={stampSrc}
                        alt="Cafe 1B Proprietor Stamp"
                        className="invoice-stamp-img"
                      />
                      {showSignature && (
                        <img
                          src={sigSrc}
                          alt="Proprietor Signature"
                          className="invoice-signature-overlay"
                        />
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: 11.5,
                        fontWeight: 700,
                        letterSpacing: '0.04em',
                        color: '#0f172a',
                        marginTop: 2,
                        paddingRight: 8,
                      }}
                    >
                      FOR {settings.businessName.toUpperCase()}
                    </div>
                  </div>
                ) : showSignature ? (
                  <div style={{ textAlign: 'center', width: 190 }}>
                    <img
                      src={sigSrc}
                      alt="Proprietor Signature"
                      className="invoice-signature-standalone"
                    />
                    <div
                      style={{
                        paddingTop: 6,
                        borderTop: '1px solid #cbd5e1',
                        fontSize: 11.5,
                        color: '#475569',
                        fontWeight: 600,
                      }}
                    >
                      Proprietor — {settings.businessName}
                    </div>
                  </div>
                ) : (
                  <div
                    style={{
                      width: 190,
                      paddingTop: 46,
                      borderTop: '1px solid #cbd5e1',
                      textAlign: 'center',
                      fontSize: 11.5,
                      color: '#64748b',
                      fontWeight: 600,
                    }}
                  >
                    Authorized Signatory
                  </div>
                )}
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
