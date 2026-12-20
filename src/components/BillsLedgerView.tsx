import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Eye,
  FilePlus2,
  Search,
  Trash2,
  Wallet,
} from 'lucide-react';
import { Bill, BillStatus, BusinessSettings, CorporateOffice } from '../types/pos';
import {
  calculateBillTotals,
  formatCurrency,
  formatDisplayDate,
} from '../utils/invoice';
import { StatusBadge } from './StatusBadge';

interface BillsLedgerViewProps {
  bills: Bill[];
  offices: CorporateOffice[];
  settings: BusinessSettings;
  onNewBill: () => void;
  onEditBill: (bill: Bill) => void;
  onPreviewBill: (bill: Bill) => void;
  onRecordPayment: (bill: Bill) => void;
  onDeleteBill: (bill: Bill) => Promise<void>;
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
}) => {
  const [search, setSearch] = useState('');
  const [officeFilter, setOfficeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unpaid' | BillStatus>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const sym = settings.currencySymbol || '₹';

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
        bill.notes.toLowerCase().includes(q)
      );
    });
  }, [bills, search, officeFilter, statusFilter]);

  const filteredSummary = useMemo(() => {
    return filteredBills.reduce(
      (acc, b) => {
        const t = calculateBillTotals(b);
        acc.total += t.finalTotal;
        acc.due += t.balanceDue;
        acc.tiffins += t.totalTiffinCount;
        return acc;
      },
      { total: 0, due: 0, tiffins: 0 }
    );
  }, [filteredBills]);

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
      `*${settings.businessName}* — Corporate Tiffin Dues`,
      `Office: ${bill.officeNameSnapshot}`,
      `Invoice #: *${bill.invoiceNumber}*`,
      `Period: ${formatDisplayDate(bill.periodStart)} to ${formatDisplayDate(bill.periodEnd)}`,
      lines,
      `\nTotal: ${formatCurrency(t.finalTotal, sym)}`,
      bill.amountPaid > 0 ? `Paid: ${formatCurrency(bill.amountPaid, sym)}` : '',
      `*Pending Due: ${formatCurrency(t.balanceDue, sym)}* (Due ${bill.dueDate})`,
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
      <div className="card-header" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', flex: 1 }}>
          <div style={{ position: 'relative', minWidth: 240, flex: 1, maxWidth: 340 }}>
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
              placeholder="Search invoice # (e.g. TCS-12-26-02) or office..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="select"
            style={{ width: 190 }}
            value={officeFilter}
            onChange={(e) => setOfficeFilter(e.target.value)}
          >
            <option value="all">All Corporate Offices</option>
            {offices.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} ({o.prefix})
              </option>
            ))}
          </select>

          <select
            className="select"
            style={{ width: 170 }}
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

        <button type="button" className="btn btn-primary" onClick={onNewBill}>
          <FilePlus2 size={15} />
          New Bill
        </button>
      </div>

      {/* Filter Summary Bar */}
      <div
        style={{
          padding: '10px 20px',
          background: 'var(--bg-subtle)',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          gap: 24,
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
          Tiffins:{' '}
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
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Invoice #</th>
              <th>Corporate Office</th>
              <th>Item Counts Breakdown</th>
              <th>Period / Due</th>
              <th>Status</th>
              <th className="text-right">Total</th>
              <th className="text-right">Balance Due</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredBills.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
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
              filteredBills.map((bill) => {
                const t = calculateBillTotals(bill);
                const breakdown = bill.items
                  .filter((i) => i.quantity > 0)
                  .map((i) => `${i.label}: ${i.quantity}`)
                  .join(' • ');

                return (
                  <tr key={bill.id}>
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
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }} className="tabular">
                        {t.totalTiffinCount} total tiffins
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {breakdown || 'Manual total'}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontSize: 12.5 }}>
                        {bill.periodStart} → {bill.periodEnd}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        Due: {bill.dueDate}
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
    </div>
  );
};
