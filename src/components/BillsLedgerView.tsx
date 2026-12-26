import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Edit3,
  Eye,
  FilePlus2,
  FileSpreadsheet,
  Layers,
  Search,
  ShieldCheck,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { Bill, BillStatus, BusinessSettings, CorporateOffice } from '../types/pos';
import {
  calculateBillTotals,
  formatCurrency,
  formatDisplayDate,
} from '../utils/invoice';
import { exportBillsReportExcel } from '../utils/excelExport';
import { StatusBadge } from './StatusBadge';
import { Pagination } from './Pagination';

interface BillsLedgerViewProps {
  bills: Bill[];
  offices: CorporateOffice[];
  settings: BusinessSettings;
  onNewBill: () => void;
  onEditBill: (bill: Bill) => void;
  onPreviewBill: (bill: Bill) => void;
  onRecordPayment: (bill: Bill) => void;
  onDeleteBill: (bill: Bill) => Promise<void>;
  onOpenCombinedDue: (selectedBills: Bill[]) => void;
}

export const BillsLedgerView: React.FC<BillsLedgerViewProps> = ({
  bills,
  offices,
  settings,
  onNewBill,
  onEditBill,
  onPreviewBill,
  onRecordPayment,
  onDeleteBill,
  onOpenCombinedDue,
}) => {
  const [search, setSearch] = useState('');
  const [officeFilter, setOfficeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unpaid' | BillStatus>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [proofBill, setProofBill] = useState<Bill | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  const sym = settings.currencySymbol || '₹';

  useEffect(() => {
    setPage(1);
  }, [search, officeFilter, statusFilter]);

  useEffect(() => {
    const validIds = new Set(bills.map((b) => b.id));
    setSelectedIds((prev) => prev.filter((id) => validIds.has(id)));
  }, [bills]);

  const filteredBills = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bills.filter((bill) => {
      if (officeFilter !== 'all' && bill.officeId !== officeFilter) return false;
      const totals = calculateBillTotals(bill);
      if (statusFilter === 'unpaid') {
        if (totals.balanceDue <= 0) return false;
      } else if (statusFilter !== 'all' && bill.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        bill.invoiceNumber.toLowerCase().includes(q) ||
        bill.officeNameSnapshot.toLowerCase().includes(q) ||
        (bill.groupNameSnapshot || '').toLowerCase().includes(q) ||
        (bill.companyNameSnapshot || '').toLowerCase().includes(q) ||
        (bill.orderedByName || '').toLowerCase().includes(q) ||
        (bill.orderedByMobile || '').toLowerCase().includes(q) ||
        bill.notes.toLowerCase().includes(q)
      );
    });
  }, [bills, search, officeFilter, statusFilter]);

  const safePage = Math.min(
    page,
    Math.max(1, Math.ceil(filteredBills.length / pageSize))
  );
  const pagedBills = useMemo(
    () =>
      filteredBills.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredBills, safePage, pageSize]
  );

  const filteredSummary = useMemo(() => {
    return filteredBills.reduce(
      (acc, b) => {
        const t = calculateBillTotals(b);
        acc.total += t.finalTotal;
        acc.due += t.balanceDue;
        acc.tiffins += t.totalTiffinCount;
        if (t.balanceDue > 0) acc.unpaidCount += 1;
        return acc;
      },
      { total: 0, due: 0, tiffins: 0, unpaidCount: 0 }
    );
  }, [filteredBills]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const selectedBills = useMemo(
    () => bills.filter((b) => selectedSet.has(b.id)),
    [bills, selectedSet]
  );

  const selectedSummary = useMemo(() => {
    return selectedBills.reduce(
      (acc, b) => {
        const t = calculateBillTotals(b);
        acc.total += t.finalTotal;
        acc.due += t.balanceDue;
        acc.lunches += t.totalTiffinCount;
        return acc;
      },
      { total: 0, due: 0, lunches: 0 }
    );
  }, [selectedBills]);

  const allPagedSelected =
    pagedBills.length > 0 && pagedBills.every((b) => selectedSet.has(b.id));

  const toggleSelectBill = (billId: string) => {
    setSelectedIds((prev) =>
      prev.includes(billId)
        ? prev.filter((id) => id !== billId)
        : [...prev, billId]
    );
  };

  const toggleSelectPaged = () => {
    const pageIds = pagedBills.map((b) => b.id);
    if (allPagedSelected) {
      const pageSet = new Set(pageIds);
      setSelectedIds((prev) => prev.filter((id) => !pageSet.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const selectUnpaidFiltered = () => {
    const unpaidIds = filteredBills
      .filter((b) => calculateBillTotals(b).balanceDue > 0)
      .map((b) => b.id);
    setSelectedIds(unpaidIds);
  };

  const copyDuesMessage = async (bill: Bill) => {
    const t = calculateBillTotals(bill);
    const lines = [...bill.items]
      .filter((i) => i.quantity > 0)
      .sort((a, b) =>
        (a.deliveryDate || '').localeCompare(b.deliveryDate || '')
      )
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

    const msg = [
      `*${settings.businessName}* — Corporate Lunch Dues`,
      `Office: ${bill.officeNameSnapshot}`,
      `Invoice #: *${bill.invoiceNumber}*`,
      `Period: ${formatDisplayDate(bill.periodStart)} to ${formatDisplayDate(bill.periodEnd)}`,
      lines,
      `\nTotal: ${formatCurrency(t.finalTotal, sym)}`,
      bill.amountPaid > 0 ? `Paid: ${formatCurrency(bill.amountPaid, sym)}` : '',
      `*Pending Due: ${formatCurrency(t.balanceDue, sym)}* (Due ${formatDisplayDate(bill.dueDate)})`,
      settings.upiId ? `UPI: ${settings.upiId}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(msg);
      setCopiedId(bill.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="card">
      <div className="card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
            flex: 1,
            minWidth: 0,
          }}
        >
          <div style={{ position: 'relative', minWidth: 200, flex: '1 1 240px', maxWidth: 340 }}>
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: 11,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              className="input"
              style={{ paddingLeft: 34 }}
              placeholder="Search invoice # or branch..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="select"
            style={{ flex: '1 1 160px', maxWidth: 220 }}
            value={officeFilter}
            onChange={(e) => setOfficeFilter(e.target.value)}
          >
            <option value="all">All Branches</option>
            {offices.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} {o.groupName ? `(${o.groupName})` : `(${o.prefix})`}
              </option>
            ))}
          </select>

          <select
            className="select"
            style={{ flex: '1 1 140px', maxWidth: 180 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
          >
            <option value="all">All Statuses</option>
            <option value="unpaid">Unpaid / Has Dues</option>
            <option value="sent">Sent / Due</option>
            <option value="partial">Partially Paid</option>
            <option value="overdue">Overdue</option>
            <option value="paid">Paid</option>
            <option value="draft">Draft</option>
          </select>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={filteredBills.length === 0}
            onClick={() =>
              exportBillsReportExcel({
                bills: filteredBills,
                offices,
                settings,
                fileNamePrefix: 'Cafe-1B-Bills-Report',
              })
            }
          >
            <FileSpreadsheet size={15} />
            Export Excel (.xlsx)
          </button>
          <button type="button" className="btn btn-primary" onClick={onNewBill}>
            <FilePlus2 size={15} />
            New Bill
          </button>
        </div>
      </div>

      {/* Filter Summary Bar */}
      <div
        style={{
          padding: '10px 18px',
          background: 'var(--bg-subtle)',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          gap: 18,
          flexWrap: 'wrap',
          fontSize: 13,
          color: 'var(--text-secondary)',
        }}
      >
        <span>
          Showing <strong className="tabular">{filteredBills.length}</strong>{' '}
          bill(s)
        </span>
        <span>
          Lunches:{' '}
          <strong className="tabular">{filteredSummary.tiffins}</strong>
        </span>
        <span>
          Billed:{' '}
          <strong className="tabular">
            {formatCurrency(filteredSummary.total, sym)}
          </strong>
        </span>
        <span>
          Pending Due:{' '}
          <strong className="tabular" style={{ color: 'var(--rose)' }}>
            {formatCurrency(filteredSummary.due, sym)}
          </strong>
        </span>
        {filteredSummary.unpaidCount > 0 && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ marginLeft: 'auto', borderRadius: 0 }}
            onClick={selectUnpaidFiltered}
          >
            Select Unpaid ({filteredSummary.unpaidCount})
          </button>
        )}
      </div>

      {/* Multi-Bill Selection Action Bar */}
      {selectedBills.length > 0 && (
        <div
          style={{
            padding: '10px 18px',
            background: '#fff7ed',
            borderBottom: '1px solid #fdba74',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            borderRadius: 0,
          }}
        >
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center', fontSize: 13 }}>
            <strong style={{ color: '#9a3412' }}>
              {selectedBills.length} bill(s) selected
            </strong>
            <span style={{ color: 'var(--text-secondary)' }}>
              Lunches: <strong className="tabular">{selectedSummary.lunches}</strong>
            </span>
            <span style={{ color: 'var(--text-secondary)' }}>
              Combined Total:{' '}
              <strong className="tabular">{formatCurrency(selectedSummary.total, sym)}</strong>
            </span>
            <span style={{ color: 'var(--rose)', fontWeight: 700 }} className="tabular">
              Due: {formatCurrency(selectedSummary.due, sym)}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ borderRadius: 0 }}
              onClick={() => setSelectedIds([])}
            >
              Clear Selection
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ borderRadius: 0 }}
              onClick={() => onOpenCombinedDue(selectedBills)}
            >
              <Layers size={14} />
              Combined Due Bill ({selectedBills.length})
            </button>
          </div>
        </div>
      )}

      {/* Desktop Table */}
      <div className="table-wrap desktop-only-table">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 38, textAlign: 'center' }}>
                <input
                  type="checkbox"
                  aria-label="Select all bills on this page"
                  checked={allPagedSelected}
                  onChange={toggleSelectPaged}
                  style={{ width: 15, height: 15, accentColor: 'var(--accent)', cursor: 'pointer' }}
                />
              </th>
              <th>Invoice #</th>
              <th>Branch &amp; Group</th>
              <th>Item Counts Breakdown</th>
              <th>Period / Due</th>
              <th>Status</th>
              <th className="text-right">Total</th>
              <th className="text-right">Balance Due</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {pagedBills.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  style={{
                    textAlign: 'center',
                    padding: 36,
                    color: 'var(--text-muted)',
                  }}
                >
                  No matching bills found. Try clearing filters or generate a new bill.
                </td>
              </tr>
            ) : (
              pagedBills.map((bill) => {
                const t = calculateBillTotals(bill);
                const breakdown = bill.items
                  .filter((i) => i.quantity > 0)
                  .map((i) => `${i.label}: ${i.quantity}`)
                  .join(' • ');
                const isSelected = selectedSet.has(bill.id);

                return (
                  <tr
                    key={bill.id}
                    style={isSelected ? { background: '#fff7ed' } : undefined}
                  >
                    <td style={{ textAlign: 'center' }}>
                      <input
                        type="checkbox"
                        aria-label={`Select invoice ${bill.invoiceNumber}`}
                        checked={isSelected}
                        onChange={() => toggleSelectBill(bill.id)}
                        style={{ width: 15, height: 15, accentColor: 'var(--accent)', cursor: 'pointer' }}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm mono"
                        style={{
                          padding: '2px 6px',
                          fontWeight: 700,
                          color: 'var(--accent)',
                        }}
                        onClick={() => onPreviewBill(bill)}
                      >
                        {bill.invoiceNumber}
                      </button>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', paddingLeft: 6 }}>
                        Bill #{String(bill.sequenceCount).padStart(2, '0')}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>
                        {bill.officeNameSnapshot}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {bill.groupNameSnapshot ? `${bill.groupNameSnapshot} • ` : ''}
                        <span className="mono">{bill.officePrefix}</span>
                      </div>
                      {(bill.orderedByName || bill.orderedByMobile) && (
                        <div style={{ fontSize: 11.5, color: '#047857', marginTop: 2 }}>
                          Order: {bill.orderedByName || 'Customer'}
                          {bill.orderedByMobile ? ` (${bill.orderedByMobile})` : ''}
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }} className="tabular">
                        {t.totalTiffinCount} total lunches
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {breakdown || 'Manual total'}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontSize: 12.5 }}>
                        {formatDisplayDate(bill.periodStart)} →{' '}
                        {formatDisplayDate(bill.periodEnd)}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        Due: {formatDisplayDate(bill.dueDate)}
                      </div>
                    </td>
                    <td>
                      <StatusBadge status={bill.status} />
                    </td>
                    <td className="text-right tabular" style={{ fontWeight: 700 }}>
                      {formatCurrency(t.finalTotal, sym)}
                      {t.isOverridden && (
                        <div style={{ fontSize: 11, color: 'var(--amber)' }}>
                          Overridden
                        </div>
                      )}
                    </td>
                    <td
                      className="text-right tabular"
                      style={{
                        fontWeight: 700,
                        color:
                          t.balanceDue > 0 ? 'var(--rose)' : 'var(--emerald)',
                      }}
                    >
                      {formatCurrency(t.balanceDue, sym)}
                      {bill.amountPaid > 0 && t.balanceDue > 0 && (
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          Paid {formatCurrency(bill.amountPaid, sym)}
                        </div>
                      )}
                    </td>
                    <td className="text-right">
                      <div
                        style={{
                          display: 'inline-flex',
                          gap: 3,
                          justifyContent: 'flex-end',
                        }}
                      >
                        {(bill.orderProofImageDataUrl ||
                          bill.orderedByName ||
                          bill.orderedByMobile) && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon"
                            title="View Internal Order Proof (Hidden from Bill)"
                            style={{ color: '#0284c7' }}
                            onClick={() => setProofBill(bill)}
                          >
                            <ShieldCheck size={15} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          title="Preview / Print Invoice"
                          onClick={() => onPreviewBill(bill)}
                        >
                          <Eye size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          title="Edit Bill"
                          onClick={() => onEditBill(bill)}
                        >
                          <Edit3 size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          title="Record Payment"
                          style={{ color: 'var(--emerald)' }}
                          onClick={() => onRecordPayment(bill)}
                        >
                          <Wallet size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          title="Copy Dues Reminder (WhatsApp/Email)"
                          onClick={() => copyDuesMessage(bill)}
                        >
                          {copiedId === bill.id ? (
                            <Check size={15} color="var(--emerald)" />
                          ) : (
                            <Copy size={15} />
                          )}
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-icon"
                          title="Delete Bill"
                          onClick={() => onDeleteBill(bill)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Card List */}
      <div className="mobile-card-list">
        {pagedBills.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: 28,
              color: 'var(--text-muted)',
              fontSize: 13.5,
            }}
          >
            No matching bills found. Try clearing filters or generate a new bill.
          </div>
        ) : (
          pagedBills.map((bill) => {
            const t = calculateBillTotals(bill);
            const isSelected = selectedSet.has(bill.id);
            return (
              <div
                key={bill.id}
                className="mobile-card"
                style={
                  isSelected
                    ? { borderColor: 'var(--accent)', background: '#fff7ed' }
                    : undefined
                }
              >
                <div className="mobile-card-top">
                  <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                    <input
                      type="checkbox"
                      aria-label={`Select invoice ${bill.invoiceNumber}`}
                      checked={isSelected}
                      onChange={() => toggleSelectBill(bill.id)}
                      style={{
                        width: 17,
                        height: 17,
                        marginTop: 3,
                        accentColor: 'var(--accent)',
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    />
                    <div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm mono"
                        style={{
                          padding: 0,
                          fontWeight: 800,
                          fontSize: 14.5,
                          color: 'var(--accent)',
                        }}
                        onClick={() => onPreviewBill(bill)}
                      >
                        {bill.invoiceNumber}
                      </button>
                      <div className="mobile-card-title" style={{ marginTop: 2 }}>
                        {bill.officeNameSnapshot}
                      </div>
                      <div className="mobile-card-meta">
                        {bill.groupNameSnapshot ? `${bill.groupNameSnapshot} • ` : ''}
                        {formatDisplayDate(bill.periodStart)} →{' '}
                        {formatDisplayDate(bill.periodEnd)}
                      </div>
                    </div>
                  </div>
                  <StatusBadge status={bill.status} />
                </div>

                <div className="mobile-card-stats">
                  <div>
                    <div className="mobile-card-stat-label">Lunches</div>
                    <div className="mobile-card-stat-val">
                      {t.totalTiffinCount}
                    </div>
                  </div>
                  <div>
                    <div className="mobile-card-stat-label">Total</div>
                    <div className="mobile-card-stat-val">
                      {formatCurrency(t.finalTotal, sym)}
                    </div>
                  </div>
                  <div>
                    <div className="mobile-card-stat-label">Balance Due</div>
                    <div
                      className="mobile-card-stat-val"
                      style={{
                        color:
                          t.balanceDue > 0 ? 'var(--rose)' : 'var(--emerald)',
                      }}
                    >
                      {formatCurrency(t.balanceDue, sym)}
                    </div>
                  </div>
                </div>

                <div className="mobile-card-meta">
                  Due: <strong>{formatDisplayDate(bill.dueDate)}</strong>
                  {bill.amountPaid > 0 && (
                    <> • Paid {formatCurrency(bill.amountPaid, sym)}</>
                  )}
                  {(bill.orderedByName || bill.orderedByMobile) && (
                    <div style={{ color: '#047857', marginTop: 2 }}>
                      Ordered by: {bill.orderedByName || 'Customer'}
                      {bill.orderedByMobile ? ` • ${bill.orderedByMobile}` : ''}
                    </div>
                  )}
                </div>

                <div className="mobile-card-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => onPreviewBill(bill)}
                  >
                    <Eye size={14} /> View / Print
                  </button>
                  {(bill.orderProofImageDataUrl ||
                    bill.orderedByName ||
                    bill.orderedByMobile) && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ color: '#0284c7' }}
                      onClick={() => setProofBill(bill)}
                    >
                      <ShieldCheck size={14} /> Proof
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onEditBill(bill)}
                  >
                    <Edit3 size={14} /> Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ color: 'var(--emerald)' }}
                    onClick={() => onRecordPayment(bill)}
                  >
                    <Wallet size={14} /> Pay
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    title="Copy Dues Reminder"
                    onClick={() => copyDuesMessage(bill)}
                  >
                    {copiedId === bill.id ? (
                      <Check size={15} color="var(--emerald)" />
                    ) : (
                      <Copy size={15} />
                    )}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-ghost btn-icon"
                    title="Delete Bill"
                    onClick={() => onDeleteBill(bill)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <Pagination
        currentPage={safePage}
        totalItems={filteredBills.length}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
        pageSizeOptions={[8, 15, 30]}
        itemLabel="bills"
      />

      {/* Internal Order Proof Verification Modal (Never printed on customer bill) */}
      {proofBill && (
        <div className="modal-backdrop" onClick={() => setProofBill(null)}>
          <div
            className="modal-card"
            style={{ maxWidth: 640 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <ShieldCheck size={18} color="var(--emerald)" />
                <h3>Order Proof — {proofBill.invoiceNumber}</h3>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setProofBill(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div
              className="modal-body"
              style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
            >
              <div
                style={{
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border)',
                  padding: 12,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                  gap: 10,
                  fontSize: 13,
                }}
              >
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                    Branch / Office
                  </div>
                  <div style={{ fontWeight: 700, marginTop: 2 }}>
                    {proofBill.officeNameSnapshot}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                    Customer Name
                  </div>
                  <div style={{ fontWeight: 700, marginTop: 2 }}>
                    {proofBill.orderedByName || '—'}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                    Mobile Number
                  </div>
                  <div className="mono" style={{ fontWeight: 700, marginTop: 2 }}>
                    {proofBill.orderedByMobile || '—'}
                  </div>
                </div>
              </div>

              {proofBill.orderProofImageDataUrl ? (
                <div
                  style={{
                    border: '1px solid var(--border)',
                    background: '#f8fafc',
                    padding: 10,
                    textAlign: 'center',
                  }}
                >
                  <img
                    src={proofBill.orderProofImageDataUrl}
                    alt={`Order proof for ${proofBill.invoiceNumber}`}
                    style={{
                      maxWidth: '100%',
                      maxHeight: 420,
                      objectFit: 'contain',
                      display: 'block',
                      margin: '0 auto',
                    }}
                  />
                </div>
              ) : (
                <div
                  style={{
                    border: '1px dashed var(--border-strong)',
                    padding: 24,
                    textAlign: 'center',
                    color: 'var(--text-muted)',
                    fontSize: 13,
                  }}
                >
                  No screenshot attached — customer name &amp; mobile recorded above.
                </div>
              )}

              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Internal record only — this proof image is never shown on printed or PDF bills.
              </div>
            </div>

            <div className="modal-footer">
              {proofBill.orderProofImageDataUrl && (
                <a
                  href={proofBill.orderProofImageDataUrl}
                  download={`${proofBill.invoiceNumber}-order-proof.jpg`}
                  className="btn btn-secondary"
                >
                  <Download size={15} />
                  Download Proof Image
                </a>
              )}
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setProofBill(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
