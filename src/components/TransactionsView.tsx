import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  CheckCircle2,
  Eye,
  FileSpreadsheet,
  Plus,
  Search,
  Split,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  Bill,
  CorporateOffice,
  PaymentMode,
  PaymentTransaction,
  PaymentType,
} from '../types/pos';
import {
  calculateBillTotals,
  formatCurrency,
  formatDisplayDate,
} from '../utils/invoice';
import { exportTransactionsExcel } from '../utils/excelExport';
import { Pagination } from './Pagination';

interface TransactionsViewProps {
  transactions: PaymentTransaction[];
  bills: Bill[];
  offices: CorporateOffice[];
  currencySymbol: string;
  onRecordPayment: () => void;
  onPreviewBillById: (billId: string) => void;
  onDeleteTransaction: (tx: PaymentTransaction) => Promise<void>;
}

const TYPE_META: Record<
  PaymentType,
  { label: string; className: string }
> = {
  part: { label: 'Part Payment', className: 'badge badge-partial' },
  full: { label: 'Full Settlement', className: 'badge badge-paid' },
  advance: { label: 'Advance', className: 'badge badge-sent' },
  adjustment: { label: 'Adjustment', className: 'badge badge-draft' },
};

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  transactions = [],
  bills = [],
  offices = [],
  currencySymbol,
  onRecordPayment,
  onPreviewBillById,
  onDeleteTransaction,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | PaymentType>('all');
  const [modeFilter, setModeFilter] = useState<'all' | PaymentMode>('all');
  const [officeFilter, setOfficeFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setPage(1);
  }, [search, typeFilter, modeFilter, officeFilter]);

  const stats = useMemo(() => {
    const totalReceived = transactions.reduce((s, t) => s + t.amount, 0);
    const partTxs = transactions.filter((t) => t.paymentType === 'part');
    const fullTxs = transactions.filter((t) => t.paymentType === 'full');
    const totalOutstanding = bills.reduce(
      (s, b) => s + calculateBillTotals(b).balanceDue,
      0
    );
    return {
      totalReceived,
      partCount: partTxs.length,
      partAmount: partTxs.reduce((s, t) => s + t.amount, 0),
      fullCount: fullTxs.length,
      fullAmount: fullTxs.reduce((s, t) => s + t.amount, 0),
      totalOutstanding,
    };
  }, [transactions, bills]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.paymentType !== typeFilter) return false;
      if (modeFilter !== 'all' && tx.paymentMode !== modeFilter) return false;
      if (officeFilter !== 'all' && tx.officeId !== officeFilter) return false;
      if (!q) return true;
      return (
        tx.invoiceNumber.toLowerCase().includes(q) ||
        tx.officeName.toLowerCase().includes(q) ||
        tx.groupName.toLowerCase().includes(q) ||
        tx.referenceNo.toLowerCase().includes(q) ||
        tx.notes.toLowerCase().includes(q)
      );
    });
  }, [transactions, search, typeFilter, modeFilter, officeFilter]);

  const safePage = Math.min(
    page,
    Math.max(1, Math.ceil(filtered.length / pageSize))
  );
  const paged = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize]
  );

  const filteredTotal = useMemo(
    () => filtered.reduce((s, t) => s + t.amount, 0),
    [filtered]
  );

  return (
    <div>
      {/* KPI Summary */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span>Total Collected (Logged)</span>
            <div
              className="kpi-icon"
              style={{
                background: 'var(--emerald-soft)',
                color: 'var(--emerald)',
              }}
            >
              <ArrowDownLeft size={18} />
            </div>
          </div>
          <div className="kpi-value" style={{ color: 'var(--emerald)' }}>
            {formatCurrency(stats.totalReceived, currencySymbol)}
          </div>
          <div className="kpi-sub">
            Across {transactions.length} payment transaction(s)
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Part Payments</span>
            <div
              className="kpi-icon"
              style={{
                background: 'var(--amber-soft)',
                color: 'var(--amber)',
              }}
            >
              <Split size={18} />
            </div>
          </div>
          <div className="kpi-value" style={{ color: 'var(--amber)' }}>
            {formatCurrency(stats.partAmount, currencySymbol)}
          </div>
          <div className="kpi-sub">
            {stats.partCount} partial installment(s) recorded
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Full Settlements</span>
            <div
              className="kpi-icon"
              style={{ background: 'var(--blue-soft)', color: 'var(--blue)' }}
            >
              <CheckCircle2 size={18} />
            </div>
          </div>
          <div className="kpi-value">
            {formatCurrency(stats.fullAmount, currencySymbol)}
          </div>
          <div className="kpi-sub">
            {stats.fullCount} final settlement(s)
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Remaining Dues</span>
            <div
              className="kpi-icon"
              style={{ background: 'var(--rose-soft)', color: 'var(--rose)' }}
            >
              <Wallet size={18} />
            </div>
          </div>
          <div className="kpi-value" style={{ color: 'var(--rose)' }}>
            {formatCurrency(stats.totalOutstanding, currencySymbol)}
          </div>
          <div className="kpi-sub">Pending across open bills</div>
        </div>
      </div>

      {/* Main Transactions Ledger Card */}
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
            <div
              style={{
                position: 'relative',
                minWidth: 200,
                flex: '1 1 220px',
                maxWidth: 300,
              }}
            >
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
                placeholder="Search invoice #, UTR, branch..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className="select"
              style={{ flex: '1 1 140px', maxWidth: 170 }}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as any)}
            >
              <option value="all">All Payment Types</option>
              <option value="part">Part Payments</option>
              <option value="full">Full Settlements</option>
              <option value="advance">Advance</option>
              <option value="adjustment">Adjustment</option>
            </select>

            <select
              className="select"
              style={{ flex: '1 1 130px', maxWidth: 160 }}
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value as any)}
            >
              <option value="all">All Modes</option>
              <option value="UPI">UPI</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Cash">Cash</option>
              <option value="Cheque">Cheque</option>
              <option value="Card">Card</option>
              <option value="Adjustment">Adjustment</option>
            </select>

            <select
              className="select"
              style={{ flex: '1 1 160px', maxWidth: 210 }}
              value={officeFilter}
              onChange={(e) => setOfficeFilter(e.target.value)}
            >
              <option value="all">All Branches</option>
              {offices.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} {o.groupName ? `(${o.groupName})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={filtered.length === 0}
              onClick={() =>
                exportTransactionsExcel({
                  transactions: filtered,
                  fileNamePrefix: 'Cafe-1B-Transactions',
                })
              }
            >
              <FileSpreadsheet size={15} />
              Export Excel (.xlsx)
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={onRecordPayment}
            >
              <Plus size={15} />
              Record Payment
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
            Showing <strong className="tabular">{filtered.length}</strong>{' '}
            transaction(s)
          </span>
          <span>
            Filtered Received:{' '}
            <strong className="tabular" style={{ color: 'var(--emerald)' }}>
              {formatCurrency(filteredTotal, currencySymbol)}
            </strong>
          </span>
        </div>

        {/* Desktop Table */}
        <div className="table-wrap desktop-only-table">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Invoice #</th>
                <th>Branch &amp; Group</th>
                <th>Type</th>
                <th>Mode &amp; Ref #</th>
                <th>Notes</th>
                <th className="text-right">Amount</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    style={{
                      textAlign: 'center',
                      padding: 36,
                      color: 'var(--text-muted)',
                    }}
                  >
                    No payment transactions recorded yet. Click &ldquo;Record
                    Payment&rdquo; to log a full or part payment.
                  </td>
                </tr>
              ) : (
                paged.map((tx) => {
                  const meta = TYPE_META[tx.paymentType] || TYPE_META.part;
                  return (
                    <tr key={tx.id}>
                      <td className="tabular" style={{ whiteSpace: 'nowrap' }}>
                        {formatDisplayDate(tx.paymentDate)}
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
                          onClick={() => onPreviewBillById(tx.billId)}
                        >
                          {tx.invoiceNumber}
                        </button>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{tx.officeName}</div>
                        {tx.groupName && (
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {tx.groupName}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className={meta.className}>{meta.label}</span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{tx.paymentMode}</div>
                        {tx.referenceNo && (
                          <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {tx.referenceNo}
                          </div>
                        )}
                      </td>
                      <td style={{ fontSize: 12.5, color: 'var(--text-secondary)', maxWidth: 220 }}>
                        {tx.notes || '—'}
                      </td>
                      <td
                        className="text-right tabular"
                        style={{
                          fontWeight: 800,
                          color:
                            tx.amount >= 0 ? 'var(--emerald)' : 'var(--rose)',
                        }}
                      >
                        {formatCurrency(tx.amount, currencySymbol)}
                      </td>
                      <td className="text-right">
                        <div style={{ display: 'inline-flex', gap: 4 }}>
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon"
                            title="View Invoice"
                            onClick={() => onPreviewBillById(tx.billId)}
                          >
                            <Eye size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-ghost btn-icon"
                            title="Delete Transaction (recalculates bill due)"
                            onClick={() => onDeleteTransaction(tx)}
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
          {paged.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: 28,
                color: 'var(--text-muted)',
                fontSize: 13.5,
              }}
            >
              No payment transactions recorded yet. Tap &ldquo;Record Payment&rdquo;
              to log a full or part payment.
            </div>
          ) : (
            paged.map((tx) => {
              const meta = TYPE_META[tx.paymentType] || TYPE_META.part;
              return (
                <div key={tx.id} className="mobile-card">
                  <div className="mobile-card-top">
                    <div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm mono"
                        style={{
                          padding: 0,
                          fontWeight: 800,
                          color: 'var(--accent)',
                        }}
                        onClick={() => onPreviewBillById(tx.billId)}
                      >
                        {tx.invoiceNumber}
                      </button>
                      <div className="mobile-card-title" style={{ marginTop: 2 }}>
                        {tx.officeName}
                      </div>
                      <div className="mobile-card-meta">
                        {formatDisplayDate(tx.paymentDate)}
                        {tx.groupName ? ` • ${tx.groupName}` : ''}
                      </div>
                    </div>
                    <span className={meta.className}>{meta.label}</span>
                  </div>

                  <div className="mobile-card-stats cols-2">
                    <div>
                      <div className="mobile-card-stat-label">Mode / Ref</div>
                      <div className="mobile-card-stat-val" style={{ fontSize: 12.5 }}>
                        {tx.paymentMode}
                        {tx.referenceNo ? ` (${tx.referenceNo})` : ''}
                      </div>
                    </div>
                    <div>
                      <div className="mobile-card-stat-label">Amount</div>
                      <div
                        className="mobile-card-stat-val"
                        style={{
                          color:
                            tx.amount >= 0 ? 'var(--emerald)' : 'var(--rose)',
                        }}
                      >
                        {formatCurrency(tx.amount, currencySymbol)}
                      </div>
                    </div>
                  </div>

                  {tx.notes && (
                    <div className="mobile-card-meta">{tx.notes}</div>
                  )}

                  <div className="mobile-card-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => onPreviewBillById(tx.billId)}
                    >
                      <Eye size={14} /> View Bill
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-sm"
                      onClick={() => onDeleteTransaction(tx)}
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <Pagination
          currentPage={safePage}
          totalItems={filtered.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          pageSizeOptions={[10, 20, 40]}
          itemLabel="transactions"
        />
      </div>
    </div>
  );
};
