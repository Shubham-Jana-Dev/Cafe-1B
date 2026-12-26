import React, { useEffect, useState } from 'react';
import {
  Building2,
  Edit3,
  FilePlus2,
  FileSpreadsheet,
  Layers,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { Bill, CorporateOffice, OfficeGroup } from '../types/pos';
import { calculateBillTotals, formatCurrency } from '../utils/invoice';
import { exportBranchesExcel } from '../utils/excelExport';
import { Pagination } from './Pagination';

interface OfficesViewProps {
  groups: OfficeGroup[];
  offices: CorporateOffice[];
  bills: Bill[];
  currencySymbol: string;
  onAddGroup: () => void;
  onAddOffice: () => void;
  onEditOffice: (office: CorporateOffice) => void;
  onDeleteOffice: (office: CorporateOffice) => Promise<void>;
  onNewBillForOffice: (officeId: string) => void;
  onOpenBranchDueBill?: (officeId: string) => void;
}

export const OfficesView: React.FC<OfficesViewProps> = ({
  groups,
  offices,
  bills,
  currencySymbol,
  onAddGroup,
  onAddOffice,
  onEditOffice,
  onDeleteOffice,
  onNewBillForOffice,
  onOpenBranchDueBill,
}) => {
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  useEffect(() => {
    setPage(1);
  }, [search, groupFilter]);

  const filtered = offices.filter((o) => {
    if (groupFilter !== 'all' && (o.groupId || 'standalone') !== groupFilter) {
      return false;
    }
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      o.name.toLowerCase().includes(q) ||
      (o.groupName || '').toLowerCase().includes(q) ||
      (o.companyName || '').toLowerCase().includes(q) ||
      o.address.toLowerCase().includes(q) ||
      o.prefix.toLowerCase().includes(q)
    );
  });

  const safePage = Math.min(
    page,
    Math.max(1, Math.ceil(filtered.length / pageSize))
  );
  const pagedOffices = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Group Filter Pills */}
      <div
        style={{
          display: 'flex',
          gap: 8,
          flexWrap: 'wrap',
          alignItems: 'center',
        }}
      >
        <button
          type="button"
          className={`btn btn-sm ${
            groupFilter === 'all' ? 'btn-primary' : 'btn-secondary'
          }`}
          onClick={() => setGroupFilter('all')}
        >
          All Branches ({offices.length})
        </button>

        {groups.map((grp) => {
          const count = offices.filter((o) => o.groupId === grp.id).length;
          return (
            <button
              key={grp.id}
              type="button"
              className={`btn btn-sm ${
                groupFilter === grp.id ? 'btn-primary' : 'btn-secondary'
              }`}
              onClick={() => setGroupFilter(grp.id)}
            >
              <Layers size={13} />
              {grp.name} ({count}) •{' '}
              {formatCurrency(grp.defaultFoodPrice, currencySymbol)}
            </button>
          );
        })}

        <button
          type="button"
          className="btn btn-ghost btn-sm"
          style={{ marginLeft: 'auto', color: 'var(--accent)' }}
          onClick={onAddGroup}
        >
          <Plus size={14} /> Add Group
        </button>
      </div>

      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div
            style={{
              position: 'relative',
              minWidth: 200,
              flex: 1,
              maxWidth: 380,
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
              placeholder="Search branch (e.g. Bansdroni, Behala), group, address..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={filtered.length === 0}
              onClick={() =>
                exportBranchesExcel({
                  offices: filtered,
                  bills,
                  fileNamePrefix: 'Cafe-1B-Branches-Report',
                })
              }
            >
              <FileSpreadsheet size={15} />
              Export Excel (.xlsx)
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={onAddOffice}
            >
              <Plus size={16} />
              Add Branch / Office
            </button>
          </div>
        </div>

        {/* Desktop Table */}
        <div className="table-wrap desktop-only-table">
          <table className="data-table">
            <thead>
              <tr>
                <th>Branch &amp; Group</th>
                <th>Company &amp; Address</th>
                <th className="text-right">Food Price</th>
                <th className="text-right">Bills</th>
                <th className="text-right">Pending Dues</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pagedOffices.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    style={{
                      textAlign: 'center',
                      padding: 36,
                      color: 'var(--text-muted)',
                    }}
                  >
                    No branches found. Click &ldquo;Add Branch / Office&rdquo; to add one.
                  </td>
                </tr>
              ) : (
                pagedOffices.map((office) => {
                  const officeBills = bills.filter(
                    (b) => b.officeId === office.id
                  );
                  const due = officeBills.reduce(
                    (sum, b) => sum + calculateBillTotals(b).balanceDue,
                    0
                  );

                  return (
                    <tr key={office.id}>
                      <td>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                          }}
                        >
                          <span className="prefix-pill">{office.prefix}</span>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 14 }}>
                              {office.name}
                            </div>
                            {office.groupName && (
                              <span
                                className={`badge ${
                                  office.groupName.toLowerCase().includes('tied')
                                    ? 'badge-sent'
                                    : 'badge-partial'
                                }`}
                                style={{ marginTop: 3, fontSize: 11 }}
                              >
                                {office.groupName}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <div
                          style={{
                            fontWeight: 600,
                            fontSize: 12.5,
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {office.companyName || office.name}
                        </div>
                        {office.address && (
                          <div
                            style={{
                              fontSize: 12,
                              color: 'var(--text-muted)',
                              marginTop: 2,
                              maxWidth: 420,
                            }}
                          >
                            {office.address}
                          </div>
                        )}
                      </td>
                      <td className="text-right tabular" style={{ fontWeight: 700 }}>
                        {formatCurrency(office.foodPrice, currencySymbol)}
                      </td>
                      <td className="text-right tabular">
                        {officeBills.length}
                      </td>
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
                        <div
                          style={{
                            display: 'inline-flex',
                            gap: 6,
                            alignItems: 'center',
                          }}
                        >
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
                            onClick={() => onNewBillForOffice(office.id)}
                          >
                            <FilePlus2 size={14} />
                            Create Bill
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon"
                            title="Edit Branch"
                            onClick={() => onEditOffice(office)}
                          >
                            <Edit3 size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-ghost btn-icon"
                            title="Delete Branch"
                            onClick={() => onDeleteOffice(office)}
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
          {pagedOffices.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: 28,
                color: 'var(--text-muted)',
                fontSize: 13.5,
              }}
            >
              No branches found. Click &ldquo;Add Branch / Office&rdquo; to add one.
            </div>
          ) : (
            pagedOffices.map((office) => {
              const officeBills = bills.filter(
                (b) => b.officeId === office.id
              );
              const due = officeBills.reduce(
                (sum, b) => sum + calculateBillTotals(b).balanceDue,
                0
              );

              return (
                <div key={office.id} className="mobile-card">
                  <div className="mobile-card-top">
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 9 }}>
                      <span className="prefix-pill">{office.prefix}</span>
                      <div>
                        <div className="mobile-card-title">{office.name}</div>
                        <div className="mobile-card-meta">
                          {office.companyName || office.name}
                        </div>
                      </div>
                    </div>
                    {office.groupName && (
                      <span
                        className={`badge ${
                          office.groupName.toLowerCase().includes('tied')
                            ? 'badge-sent'
                            : 'badge-partial'
                        }`}
                        style={{ fontSize: 11, flexShrink: 0 }}
                      >
                        {office.groupName}
                      </span>
                    )}
                  </div>

                  {office.address && (
                    <div className="mobile-card-meta">{office.address}</div>
                  )}

                  <div className="mobile-card-stats">
                    <div>
                      <div className="mobile-card-stat-label">Food Rate</div>
                      <div className="mobile-card-stat-val">
                        {formatCurrency(office.foodPrice, currencySymbol)}
                      </div>
                    </div>
                    <div>
                      <div className="mobile-card-stat-label">Bills</div>
                      <div className="mobile-card-stat-val">
                        {officeBills.length}
                      </div>
                    </div>
                    <div>
                      <div className="mobile-card-stat-label">Pending Due</div>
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
                        <Layers size={14} /> Due Bill
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => onNewBillForOffice(office.id)}
                    >
                      <FilePlus2 size={14} /> Create Bill
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onEditOffice(office)}
                    >
                      <Edit3 size={14} /> Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-icon"
                      title="Delete Branch"
                      onClick={() => onDeleteOffice(office)}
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
          totalItems={filtered.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          pageSizeOptions={[8, 15, 30]}
          itemLabel="branches"
        />
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '12px 16px',
          borderRadius: 0,
          background: 'var(--bg-surface)',
          border: '1px solid var(--border)',
          fontSize: 13,
          color: 'var(--text-secondary)',
        }}
      >
        <Building2 size={16} color="var(--accent)" style={{ flexShrink: 0 }} />
        <span>
          <strong>Branch Pricing:</strong> Selecting a branch in the Bill
          Builder automatically applies that branch&apos;s{' '}
          <strong>Food Price</strong> (e.g. ₹85 for Kotak LFS Group, ₹100 for
          Kotak Tied Group).
        </span>
      </div>
    </div>
  );
};
