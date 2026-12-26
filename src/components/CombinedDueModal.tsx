import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  FileSpreadsheet,
  Printer,
  X,
} from 'lucide-react';
import { Bill, BusinessSettings, CorporateOffice } from '../types/pos';
import {
  calculateBillTotals,
  formatCurrency,
  formatDisplayDate,
  getLocalTodayIso,
  numberToIndianWords,
} from '../utils/invoice';
import { exportCombinedDueExcel } from '../utils/excelExport';
import { CafeLogo } from './CafeLogo';
import { StatusBadge } from './StatusBadge';
import cafeStampImg from '../assets/cafe-1b-stamp.png';
import proprietorSigImg from '../assets/proprietor-signature.png';

interface CombinedDueModalProps {
  isOpen: boolean;
  bills: Bill[];
  offices: CorporateOffice[];
  settings: BusinessSettings;
  onClose: () => void;
}

export const CombinedDueModal: React.FC<CombinedDueModalProps> = ({
  isOpen,
  bills,
  offices,
  settings,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [showItemized, setShowItemized] = useState(false);
  const [applyTds, setApplyTds] = useState(true);
  const [showStamp, setShowStamp] = useState(
    settings.showStampOnBills !== false
  );
  const [showSignature, setShowSignature] = useState(
    settings.showSignatureOnBills !== false
  );

  useEffect(() => {
    if (!isOpen) return;
    setApplyTds(true);
    setShowStamp(settings.showStampOnBills !== false);
    setShowSignature(settings.showSignatureOnBills !== false);
    setCopied(false);
  }, [isOpen, settings.showStampOnBills, settings.showSignatureOnBills]);

  const sortedBills = useMemo(
    () =>
      [...bills].sort((a, b) => a.issueDate.localeCompare(b.issueDate)),
    [bills]
  );

  if (!isOpen || sortedBills.length === 0) return null;

  const sym = settings.currencySymbol || '₹';
  const todayIso = getLocalTodayIso();
  const stampSrc = settings.customStampDataUrl || cafeStampImg;
  const sigSrc = settings.customSignatureDataUrl || proprietorSigImg;

  const uniqueOfficeIds = Array.from(
    new Set(sortedBills.map((b) => b.officeId))
  );
  const isSingleBranch = uniqueOfficeIds.length === 1;
  const singleOffice = isSingleBranch
    ? offices.find((o) => o.id === uniqueOfficeIds[0])
    : undefined;

  const branchNames = Array.from(
    new Set(sortedBills.map((b) => b.officeNameSnapshot))
  );
  const groupNames = Array.from(
    new Set(
      sortedBills
        .map(
          (b) =>
            b.groupNameSnapshot ||
            offices.find((o) => o.id === b.officeId)?.groupName ||
            ''
        )
        .filter(Boolean)
    )
  );
  const companyName =
    singleOffice?.companyName ||
    sortedBills[0]?.companyNameSnapshot ||
    sortedBills[0]?.officeNameSnapshot;

  const prefixForRef =
    singleOffice?.prefix || sortedBills[0]?.officePrefix || 'DUE';
  const mm = todayIso.slice(5, 7);
  const yy = todayIso.slice(2, 4);
  const statementRef = isSingleBranch
    ? `DUE-${prefixForRef}-${mm}-${yy}`
    : `DUE-${mm}-${yy}`;

  const summary = sortedBills.reduce(
    (acc, bill) => {
      const t = calculateBillTotals(bill);
      acc.lunches += t.totalTiffinCount;
      acc.billed += t.finalTotal;
      acc.tdsBase += Math.max(0, t.finalTotal - t.taxAmount);
      acc.paid += bill.amountPaid;
      acc.due += t.balanceDue;
      return acc;
    },
    { lunches: 0, billed: 0, tdsBase: 0, paid: 0, due: 0 }
  );

  const tdsAmount = applyTds ? Math.round(summary.tdsBase * 0.01) : 0;
  const netDueAfterTds = Math.max(0, summary.due - tdsAmount);

  const allDates = sortedBills
    .flatMap((b) => [b.periodStart, b.periodEnd])
    .filter(Boolean)
    .sort();
  const overallPeriodStart = allDates[0] || todayIso;
  const overallPeriodEnd = allDates[allDates.length - 1] || todayIso;

  const buildCombinedReminder = () => {
    const billLines = sortedBills
      .map((b) => {
        const t = calculateBillTotals(b);
        const branchTag = isSingleBranch ? '' : ` (${b.officeNameSnapshot})`;
        const paidNote =
          b.amountPaid > 0
            ? ` [Total ${formatCurrency(t.finalTotal, sym)}, Paid ${formatCurrency(
                b.amountPaid,
                sym
              )}]`
            : '';
        return `• *${b.invoiceNumber}*${branchTag} (${formatDisplayDate(
          b.periodStart
        )}–${formatDisplayDate(b.periodEnd)}): Due *${formatCurrency(
          t.balanceDue,
          sym
        )}*${paidNote}`;
      })
      .join('\n');

    return [
      `*${settings.businessName}* — Consolidated Dues Statement`,
      `Ref: *${statementRef}*`,
      `Party: ${companyName}`,
      `Branch: ${branchNames.join(', ')}${
        groupNames.length > 0 ? ` (${groupNames.join(', ')})` : ''
      }`,
      `Period Covered: ${formatDisplayDate(overallPeriodStart)} to ${formatDisplayDate(
        overallPeriodEnd
      )}`,
      `Bills Included: ${sortedBills.length} (${summary.lunches} lunches)`,
      ``,
      billLines,
      ``,
      `Total Billed: ${formatCurrency(summary.billed, sym)}`,
      summary.paid > 0
        ? `Total Paid: ${formatCurrency(summary.paid, sym)}`
        : '',
      applyTds
        ? `Less 1% TDS (on ${formatCurrency(summary.tdsBase, sym)}): -${formatCurrency(tdsAmount, sym)}`
        : '',
      `*Net Consolidated Balance Due${applyTds ? ' (After 1% TDS)' : ''}: ${formatCurrency(netDueAfterTds, sym)}*`,
      settings.upiId ? `\nPay via UPI: ${settings.upiId}` : '',
      settings.bankDetails ? `Bank: ${settings.bankDetails}` : '',
      `\nThank you! — ${settings.businessName}`,
    ]
      .filter(Boolean)
      .join('\n');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildCombinedReminder());
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h3>Combined Due Bill ({sortedBills.length} bills)</h3>
            <span className="prefix-pill">{statementRef}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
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
                checked={applyTds}
                onChange={(e) => setApplyTds(e.target.checked)}
              />
              Less 1% TDS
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
              }}
            >
              <input
                type="checkbox"
                checked={showItemized}
                onChange={(e) => setShowItemized(e.target.checked)}
              />
              Itemized Dates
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
              onClick={handleCopy}
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? 'Copied' : 'Copy Dues Message'}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                exportCombinedDueExcel({
                  bills: sortedBills,
                  offices,
                  settings,
                  statementRef,
                  applyTds,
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
                background:
                  'linear-gradient(90deg, #f59e0b 0%, #fbbf24 60%, #ea580c 100%)',
                marginBottom: 14,
              }}
            />

            <div className="invoice-sheet-header">
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                <CafeLogo size={48} />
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
                      marginTop: 6,
                      lineHeight: 1.5,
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
                  Consolidated Dues Statement
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 20,
                    fontWeight: 800,
                    marginTop: 4,
                    color: '#0f172a',
                  }}
                >
                  {statementRef}
                </div>
                <div
                  style={{
                    fontSize: 12.5,
                    color: '#475569',
                    marginTop: 6,
                    lineHeight: 1.55,
                  }}
                >
                  <div>
                    Statement Date:{' '}
                    <strong>{formatDisplayDate(todayIso)}</strong>
                  </div>
                  <div>
                    Period:{' '}
                    <strong>
                      {formatDisplayDate(overallPeriodStart)} to{' '}
                      {formatDisplayDate(overallPeriodEnd)}
                    </strong>
                  </div>
                  <div>
                    Bills Included: <strong>{sortedBills.length}</strong>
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
                  {companyName}
                </div>
                <div
                  style={{
                    fontSize: 13.5,
                    fontWeight: 600,
                    color: '#0f172a',
                    marginTop: 2,
                  }}
                >
                  Branch: {branchNames.join(', ')}
                  {groupNames.length > 0 && (
                    <span style={{ color: '#ea580c', fontWeight: 600 }}>
                      {' '}
                      ({groupNames.join(', ')})
                    </span>
                  )}
                </div>
                {singleOffice?.address && (
                  <div style={{ fontSize: 12.5, color: '#475569', marginTop: 3 }}>
                    {singleOffice.address}
                  </div>
                )}
              </div>
            </div>

            {/* Included Bills Table */}
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Invoice No</th>
                    {!isSingleBranch && <th>Branch</th>}
                    <th>Delivery Period</th>
                    <th>Due Date</th>
                    <th className="text-right">Lunches</th>
                    <th className="text-right">Bill Total</th>
                    <th className="text-right">Paid</th>
                    <th className="text-right">Balance Due</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedBills.map((bill, idx) => {
                    const t = calculateBillTotals(bill);
                    const activeItems = [...bill.items]
                      .filter((i) => i.quantity > 0)
                      .sort((a, b) =>
                        (a.deliveryDate || '').localeCompare(
                          b.deliveryDate || ''
                        )
                      );

                    return (
                      <React.Fragment key={bill.id}>
                        <tr>
                          <td className="tabular">{idx + 1}</td>
                          <td>
                            <span className="mono" style={{ fontWeight: 700 }}>
                              {bill.invoiceNumber}
                            </span>{' '}
                            <span className="no-print">
                              <StatusBadge status={bill.status} />
                            </span>
                          </td>
                          {!isSingleBranch && (
                            <td style={{ fontWeight: 600 }}>
                              {bill.officeNameSnapshot}
                            </td>
                          )}
                          <td className="tabular" style={{ whiteSpace: 'nowrap' }}>
                            {formatDisplayDate(bill.periodStart)} →{' '}
                            {formatDisplayDate(bill.periodEnd)}
                          </td>
                          <td className="tabular" style={{ whiteSpace: 'nowrap' }}>
                            {formatDisplayDate(bill.dueDate)}
                          </td>
                          <td className="text-right tabular">
                            {t.totalTiffinCount}
                          </td>
                          <td className="text-right tabular">
                            {formatCurrency(t.finalTotal, sym)}
                          </td>
                          <td
                            className="text-right tabular"
                            style={{ color: '#059669' }}
                          >
                            {formatCurrency(bill.amountPaid, sym)}
                          </td>
                          <td
                            className="text-right tabular"
                            style={{
                              fontWeight: 700,
                              color:
                                t.balanceDue > 0 ? '#e11d48' : '#059669',
                            }}
                          >
                            {formatCurrency(t.balanceDue, sym)}
                          </td>
                        </tr>
                        {showItemized && activeItems.length > 0 && (
                          <tr>
                            <td
                              colSpan={isSingleBranch ? 8 : 9}
                              style={{
                                background: '#f8fafc',
                                padding: '6px 14px',
                                fontSize: 11.5,
                                color: '#475569',
                              }}
                            >
                              {activeItems.map((it) => (
                                <span
                                  key={it.id}
                                  style={{ marginRight: 14, display: 'inline-block' }}
                                >
                                  {it.deliveryDate
                                    ? `${formatDisplayDate(it.deliveryDate)}: `
                                    : ''}
                                  <strong>{it.label}</strong> ({it.quantity} ×{' '}
                                  {formatCurrency(it.unitPrice, sym)} ={' '}
                                  {formatCurrency(
                                    it.quantity * it.unitPrice,
                                    sym
                                  )}
                                  )
                                </span>
                              ))}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="invoice-totals-box">
              <div className="invoice-totals-row">
                <span>Total Lunches ({sortedBills.length} bills)</span>
                <span className="tabular">{summary.lunches}</span>
              </div>
              <div className="invoice-totals-row">
                <span>Total Billed Amount</span>
                <span className="tabular">
                  {formatCurrency(summary.billed, sym)}
                </span>
              </div>
              <div className="invoice-totals-row" style={{ color: '#059669' }}>
                <span>Total Paid / Part Payments</span>
                <span className="tabular">
                  -{formatCurrency(summary.paid, sym)}
                </span>
              </div>
              {applyTds && (
                <div className="invoice-totals-row" style={{ color: '#b45309' }}>
                  <span>
                    Less: 1% TDS{' '}
                    <span style={{ fontSize: 11.5, color: '#64748b' }}>
                      (on {formatCurrency(summary.tdsBase, sym)})
                    </span>
                  </span>
                  <span className="tabular">
                    -{formatCurrency(tdsAmount, sym)}
                  </span>
                </div>
              )}
              <div
                className="invoice-totals-row invoice-totals-grand"
                style={{
                  color: netDueAfterTds > 0 ? '#e11d48' : '#059669',
                }}
              >
                <span>
                  Net Consolidated Balance Due{applyTds ? ' (After 1% TDS)' : ''}
                </span>
                <span className="tabular">
                  {formatCurrency(netDueAfterTds, sym)}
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
                Total Due ({sym} - In Words):{' '}
              </span>
              <strong style={{ letterSpacing: '0.01em' }}>
                {numberToIndianWords(netDueAfterTds)}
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
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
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
                    Notes &amp; Terms
                  </div>
                  <div>{settings.invoiceFooterNote}</div>
                </div>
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
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-end',
                    }}
                  >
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
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
