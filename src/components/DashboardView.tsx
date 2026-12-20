import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Edit3,
  Eye,
  FilePlus2,
  PackageCheck,
  Wallet,
} from 'lucide-react';
import { Bill, CorporateOffice, OfficeGroup } from '../types/pos';
import { calculateBillTotals, formatCurrency } from '../utils/invoice';
import { StatusBadge } from './StatusBadge';

interface DashboardViewProps {
  groups: OfficeGroup[];
  bills: Bill[];
  offices: CorporateOffice[];
  currencySymbol: string;
  onNewBill: (officeId?: string) => void;
  onEditBill: (bill: Bill) => void;
  onPreviewBill: (bill: Bill) => void;
  onRecordPayment: (bill: Bill) => void;
  onNavigateTab: (tab: 'bills' | 'offices') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  groups,
  bills,
  offices,
  currencySymbol,
  onNewBill,
  onEditBill,
  onPreviewBill,
  onRecordPayment,
  onNavigateTab,
}) => {
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const summary = bills.reduce(
    (acc, bill) => {
      const t = calculateBillTotals(bill);
      acc.totalBilled += t.finalTotal;
      acc.totalCollected += bill.amountPaid;
      acc.totalDue += t.balanceDue;
      acc.totalTiffins += t.totalTiffinCount;
      if (t.balanceDue > 0 && bill.status !== 'draft') {
        acc.unpaidCount += 1;
      }
      return acc;
    },
    {
      totalBilled: 0,
      totalCollected: 0,
      totalDue: 0,
      totalTiffins: 0,
      unpaidCount: 0,
    }
  );

  // Per-office dues rollup
  const filteredOffices =
    groupFilter === 'all'
      ? offices
      : offices.filter((o) => (o.groupId || '') === groupFilter);

  const officeDues = filteredOffices.map((office) => {
    const officeBills = bills.filter((b) => b.officeId === office.id);
    const agg = officeBills.reduce(
      (acc, b) => {
        const t = calculateBillTotals(b);
        acc.billed += t.finalTotal;
        acc.paid += b.amountPaid;
        acc.due += t.balanceDue;
        acc.tiffins += t.totalTiffinCount;
        return acc;
      },
      { billed: 0, paid: 0, due: 0, tiffins: 0 }
    );
    return {
      office,
      billCount: officeBills.length,
      ...agg,
    };
  });

  // Sort pending dues first (overdue -> sent/partial -> recent)
  const pendingBills = [...bills]
    .filter((b) => calculateBillTotals(b).balanceDue > 0)
    .sort((a, b) => {
      const priority: Record<string, number> = {
        overdue: 0,
        partial: 1,
        sent: 2,
        draft: 3,
        paid: 4,
      };
      return (priority[a.status] ?? 9) - (priority[b.status] ?? 9);
    })
    .slice(0, 6);

  return (
    <div>
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span>Total Pending Dues</span>
            <div
              className="kpi-icon"
              style={{ background: 'var(--rose-soft)', color: 'var(--rose)' }}
            >
              <AlertCircle size={18} />
            </div>
          </div>
          <div className="kpi-value" style={{ color: 'var(--rose)' }}>
            {formatCurrency(summary.totalDue, currencySymbol)}
          </div>
          <div className="kpi-sub">
            {summary.unpaidCount} unpaid corporate bill(s) awaiting payment
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Total Collected</span>
            <div
              className="kpi-icon"
              style={{
                background: 'var(--emerald-soft)',
                color: 'var(--emerald)',
              }}
            >
              <CheckCircle2 size={18} />
            </div>
          </div>
          <div className="kpi-value" style={{ color: 'var(--emerald)' }}>
            {formatCurrency(summary.totalCollected, currencySymbol)}
          </div>
          <div className="kpi-sub">
            Out of {formatCurrency(summary.totalBilled, currencySymbol)} billed
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Bulk Tiffins Billed</span>
            <div
              className="kpi-icon"
              style={{
                background: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              <PackageCheck size={18} />
            </div>
          </div>
          <div className="kpi-value">{summary.totalTiffins}</div>
          <div className="kpi-sub">
            Across {bills.length} generated invoice(s)
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Active Corporate Offices</span>
            <div
              className="kpi-icon"
              style={{ background: 'var(--blue-soft)', color: 'var(--blue)' }}
            >
              <Building2 size={18} />
            </div>
          </div>
          <div className="kpi-value">{offices.length}</div>
          <div className="kpi-sub">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: 0, color: 'var(--blue)' }}
              onClick={() => onNavigateTab('offices')}
            >
              Manage or add offices <ArrowUpRight size={13} />
            </button>
          </div>
        </div>
      </div>

      <div className="grid-2">
        {/* Office-wise Dues Ledger */}
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h2>Branches — Dues Summary</h2>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`chip ${groupFilter === 'all' ? 'active' : ''}`}
                onClick={() => setGroupFilter('all')}
              >
                All ({offices.length})
              </button>
              {groups.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={`chip ${groupFilter === g.id ? 'active' : ''}`}
                  onClick={() => setGroupFilter(g.id)}
                >
                  {g.name}
                </button>
              ))}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onNavigateTab('offices')}
              >
                All Branches
              </button>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Office</th>
                  <th className="text-right">Bills</th>
                  <th className="text-right">Tiffins</th>
                  <th className="text-right">Balance Due</th>
                  <th className="text-right">Quick Action</th>
                </tr>
              </thead>
              <tbody>
                {officeDues.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      style={{
                        textAlign: 'center',
                        padding: 28,
                        color: 'var(--text-muted)',
                      }}
                    >
                      No corporate offices added yet.
                    </td>
                  </tr>
                ) : (
                  officeDues.map(({ office, billCount, tiffins, due }) => (
                    <tr key={office.id}>
                      <td>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                          }}
                        >
                          <span className="prefix-pill">{office.prefix}</span>
                          <div>
                            <div style={{ fontWeight: 600 }}>{office.name}</div>
                            <div
                              style={{
                                fontSize: 11.5,
                                color: 'var(--text-muted)',
                              }}
                            >
                              {office.groupName ? `${office.groupName} • ` : ''}
                              {formatCurrency(office.foodPrice, currencySymbol)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="text-right tabular">{billCount}</td>
                      <td className="text-right tabular">{tiffins}</td>
                      <td
                        className="text-right tabular"
                        style={{
                          fontWeight: 700,
                          color: due > 0 ? 'var(--rose)' : 'var(--emerald)',
                        }}
                      >
                        {formatCurrency(due, currencySymbol)}
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onNewBill(office.id)}
                        >
                          <FilePlus2 size={14} />
                          New Bill
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pending Dues Queue */}
        <div className="card">
          <div className="card-header">
            <h2>Pending Dues & Action Queue</h2>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigateTab('bills')}
            >
              All Bills
            </button>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Office</th>
                  <th>Status</th>
                  <th className="text-right">Due</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pendingBills.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      style={{
                        textAlign: 'center',
                        padding: 28,
                        color: 'var(--emerald)',
                        fontWeight: 600,
                      }}
                    >
                      All corporate bills are settled!
                    </td>
                  </tr>
                ) : (
                  pendingBills.map((bill) => {
                    const t = calculateBillTotals(bill);
                    return (
                      <tr key={bill.id}>
                        <td>
                          <span className="mono" style={{ fontWeight: 700 }}>
                            {bill.invoiceNumber}
                          </span>
                          <div
                            style={{ fontSize: 11.5, color: 'var(--text-muted)' }}
                          >
                            Due {bill.dueDate}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>
                            {bill.officeNameSnapshot}
                          </div>
                          <div
                            style={{ fontSize: 11.5, color: 'var(--text-muted)' }}
                          >
                            {t.totalTiffinCount} tiffins
                          </div>
                        </td>
                        <td>
                          <StatusBadge status={bill.status} />
                        </td>
                        <td
                          className="text-right tabular"
                          style={{ fontWeight: 700, color: 'var(--rose)' }}
                        >
                          {formatCurrency(t.balanceDue, currencySymbol)}
                        </td>
                        <td className="text-right">
                          <div
                            style={{
                              display: 'inline-flex',
                              gap: 4,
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
      </div>
    </div>
  );
};
