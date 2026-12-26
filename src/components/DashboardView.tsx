import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Edit3,
  Eye,
  FilePlus2,
  FileSpreadsheet,
  Layers,
  PackageCheck,
  Wallet,
} from 'lucide-react';
import { Bill, BusinessSettings, CorporateOffice, OfficeGroup } from '../types/pos';
import {
  calculateBillTotals,
  formatCurrency,
  formatDisplayDate,
} from '../utils/invoice';
import { exportBillsReportExcel } from '../utils/excelExport';
import { StatusBadge } from './StatusBadge';
import { Pagination } from './Pagination';

interface DashboardViewProps {
  groups: OfficeGroup[];
  bills: Bill[];
  offices: CorporateOffice[];
  settings: BusinessSettings;
  currencySymbol: string;
  onNewBill: (officeId?: string) => void;
  onEditBill: (bill: Bill) => void;
  onPreviewBill: (bill: Bill) => void;
  onRecordPayment: (bill: Bill) => void;
  onNavigateTab: (tab: 'bills' | 'offices') => void;
  onOpenBranchDueBill?: (officeId: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  groups,
  bills,
  offices,
  settings,
  currencySymbol,
  onNewBill,
  onEditBill,
  onPreviewBill,
  onRecordPayment,
  onNavigateTab,
  onOpenBranchDueBill,
}) => {
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [branchPage, setBranchPage] = useState(1);
  const [branchPageSize, setBranchPageSize] = useState(6);
  const [pendingPage, setPendingPage] = useState(1);
  const pendingPageSize = 5;

  useEffect(() => {
    setBranchPage(1);
  }, [groupFilter, offices.length]);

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

  const safeBranchPage = Math.min(
    branchPage,
    Math.max(1, Math.ceil(officeDues.length / branchPageSize))
  );
  const pagedOfficeDues = officeDues.slice(
    (safeBranchPage - 1) * branchPageSize,
    safeBranchPage * branchPageSize
  );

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
    });

  const safePendingPage = Math.min(
    pendingPage,
    Math.max(1, Math.ceil(pendingBills.length / pendingPageSize))
  );
  const pagedPendingBills = pendingBills.slice(
    (safePendingPage - 1) * pendingPageSize,
    safePendingPage * pendingPageSize
  );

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
            <span>Bulk Lunches Billed</span>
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
            <span>Active Branches</span>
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
              Manage or add branches <ArrowUpRight size={13} />
            </button>
          </div>
        </div>
      </div>

      <div className="grid-2">
        {/* Office-wise Dues Ledger */}
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h2>Branches — Dues Summary</h2>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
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
                onClick={() => {
                  const filteredOfficeIds = new Set(
                    filteredOffices.map((o) => o.id)
                  );
                  const scopedBills =
                    groupFilter === 'all'
                      ? bills
                      : bills.filter((b) => filteredOfficeIds.has(b.officeId));
                  const activeGroupName =
                    groupFilter === 'all'
                      ? 'All-Groups'
                      : groups
                          .find((g) => g.id === groupFilter)
                          ?.name.replace(/\s+/g, '-') || 'Group';
                  exportBillsReportExcel({
                    bills: scopedBills,
                    offices: filteredOffices,
                    settings,
                    fileNamePrefix: `Cafe-1B-Dues-${activeGroupName}`,
                  });
                }}
              >
                <FileSpreadsheet size={14} />
                Export Excel
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onNavigateTab('offices')}
              >
                All Branches
              </button>
            </div>
          </div>

          {/* Desktop Table */}
          <div className="table-wrap desktop-only-table">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Office / Branch</th>
                  <th className="text-right">Bills</th>
                  <th className="text-right">Lunches</th>
                  <th className="text-right">Balance Due</th>
                  <th className="text-right">Quick Action</th>
                </tr>
              </thead>
              <tbody>
                {pagedOfficeDues.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      style={{
                        textAlign: 'center',
                        padding: 28,
                        color: 'var(--text-muted)',
                      }}
                    >
                      No branches added yet.
                    </td>
                  </tr>
                ) : (
                  pagedOfficeDues.map(({ office, billCount, tiffins, due }) => (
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
                        <div style={{ display: 'inline-flex', gap: 6, justifyContent: 'flex-end' }}>
                          {due > 0 && onOpenBranchDueBill && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              title="Send combined due bill for all unpaid bills of this branch"
                              onClick={() => onOpenBranchDueBill(office.id)}
                            >
                              <Layers size={14} />
                              Due Bill
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => onNewBill(office.id)}
                          >
                            <FilePlus2 size={14} />
                            New Bill
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <div className="mobile-card-list">
            {pagedOfficeDues.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: 20,
                  color: 'var(--text-muted)',
                  fontSize: 13.5,
                }}
              >
                No branches added yet.
              </div>
            ) : (
              pagedOfficeDues.map(({ office, billCount, tiffins, due }) => (
                <div key={office.id} className="mobile-card">
                  <div className="mobile-card-top">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="prefix-pill">{office.prefix}</span>
                      <div>
                        <div className="mobile-card-title">{office.name}</div>
                        <div className="mobile-card-meta">
                          {office.groupName || office.companyName || 'Corporate'} •{' '}
                          <strong>
                            {formatCurrency(office.foodPrice, currencySymbol)}
                          </strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mobile-card-stats">
                    <div>
                      <div className="mobile-card-stat-label">Bills</div>
                      <div className="mobile-card-stat-val">{billCount}</div>
                    </div>
                    <div>
                      <div className="mobile-card-stat-label">Lunches</div>
                      <div className="mobile-card-stat-val">{tiffins}</div>
                    </div>
                    <div>
                      <div className="mobile-card-stat-label">Due</div>
                      <div
                        className="mobile-card-stat-val"
                        style={{
                          color: due > 0 ? 'var(--rose)' : 'var(--emerald)',
                        }}
                      >
                        {formatCurrency(due, currencySymbol)}
                      </div>
                    </div>
                  </div>

                  <div className="mobile-card-actions">
                    {due > 0 && onOpenBranchDueBill && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ color: 'var(--accent)', borderColor: 'var(--accent)' }}
                        onClick={() => onOpenBranchDueBill(office.id)}
                      >
                        <Layers size={14} />
                        Due Bill
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => onNewBill(office.id)}
                    >
                      <FilePlus2 size={14} />
                      New Bill for {office.name}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <Pagination
            currentPage={safeBranchPage}
            totalItems={officeDues.length}
            pageSize={branchPageSize}
            onPageChange={setBranchPage}
            onPageSizeChange={(size) => {
              setBranchPageSize(size);
              setBranchPage(1);
            }}
            pageSizeOptions={[6, 10, 20]}
            itemLabel="branches"
          />
        </div>

        {/* Pending Dues Queue */}
        <div className="card">
          <div className="card-header">
            <h2>Pending Dues &amp; Action Queue</h2>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigateTab('bills')}
            >
              All Bills
            </button>
          </div>

          {/* Desktop Table */}
          <div className="table-wrap desktop-only-table">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Branch</th>
                  <th>Status</th>
                  <th className="text-right">Due</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedPendingBills.length === 0 ? (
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
                  pagedPendingBills.map((bill) => {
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
                            Due {formatDisplayDate(bill.dueDate)}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>
                            {bill.officeNameSnapshot}
                          </div>
                          <div
                            style={{ fontSize: 11.5, color: 'var(--text-muted)' }}
                          >
                            {t.totalTiffinCount} lunches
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

          {/* Mobile Card List */}
          <div className="mobile-card-list">
            {pagedPendingBills.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: 20,
                  color: 'var(--emerald)',
                  fontWeight: 600,
                  fontSize: 13.5,
                }}
              >
                All corporate bills are settled!
              </div>
            ) : (
              pagedPendingBills.map((bill) => {
                const t = calculateBillTotals(bill);
                return (
                  <div key={bill.id} className="mobile-card">
                    <div className="mobile-card-top">
                      <div>
                        <div className="mono" style={{ fontWeight: 800, fontSize: 14 }}>
                          {bill.invoiceNumber}
                        </div>
                        <div className="mobile-card-title" style={{ marginTop: 2 }}>
                          {bill.officeNameSnapshot}
                        </div>
                        <div className="mobile-card-meta">
                          {bill.groupNameSnapshot ? `${bill.groupNameSnapshot} • ` : ''}
                          Due {formatDisplayDate(bill.dueDate)}
                        </div>
                      </div>
                      <StatusBadge status={bill.status} />
                    </div>

                    <div className="mobile-card-stats cols-2">
                      <div>
                        <div className="mobile-card-stat-label">Lunches</div>
                        <div className="mobile-card-stat-val">
                          {t.totalTiffinCount}
                        </div>
                      </div>
                      <div>
                        <div className="mobile-card-stat-label">Balance Due</div>
                        <div
                          className="mobile-card-stat-val"
                          style={{ color: 'var(--rose)' }}
                        >
                          {formatCurrency(t.balanceDue, currencySymbol)}
                        </div>
                      </div>
                    </div>

                    <div className="mobile-card-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => onPreviewBill(bill)}
                      >
                        <Eye size={14} /> Invoice
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => onEditBill(bill)}
                      >
                        <Edit3 size={14} /> Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ background: 'var(--emerald)' }}
                        onClick={() => onRecordPayment(bill)}
                      >
                        <Wallet size={14} /> Pay
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <Pagination
            currentPage={safePendingPage}
            totalItems={pendingBills.length}
            pageSize={pendingPageSize}
            onPageChange={setPendingPage}
            itemLabel="pending bills"
          />
        </div>
      </div>
    </div>
  );
};
