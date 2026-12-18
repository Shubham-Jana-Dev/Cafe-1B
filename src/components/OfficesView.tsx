import React, { useState } from 'react';
import {
  Building2,
  Edit3,
  FilePlus2,
  Mail,
  Phone,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { Bill, CorporateOffice } from '../types/pos';
import { calculateBillTotals, formatCurrency } from '../utils/invoice';

interface OfficesViewProps {
  offices: CorporateOffice[];
  bills: Bill[];
  currencySymbol: string;
  onAddOffice: () => void;
  onEditOffice: (office: CorporateOffice) => void;
  onDeleteOffice: (office: CorporateOffice) => Promise<void>;
  onNewBillForOffice: (officeId: string) => void;
}

export const OfficesView: React.FC<OfficesViewProps> = ({
  offices,
  bills,
  currencySymbol,
  onAddOffice,
  onEditOffice,
  onDeleteOffice,
  onNewBillForOffice,
}) => {
  const [search, setSearch] = useState('');

  const filtered = offices.filter((o) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      o.name.toLowerCase().includes(q) ||
      o.prefix.toLowerCase().includes(q) ||
      o.contactPerson.toLowerCase().includes(q)
    );
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div
            style={{
              position: 'relative',
              minWidth: 240,
              flex: 1,
              maxWidth: 360,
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
              placeholder="Search office name, 3-letter code, contact..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={onAddOffice}
          >
            <Plus size={16} />
            Add Corporate Office
          </button>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Office & Prefix</th>
                <th>Contact & Delivery Address</th>
                <th className="text-right">Typical Bulk</th>
                <th className="text-right">Bills</th>
                <th className="text-right">Total Billed</th>
                <th className="text-right">Pending Dues</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    style={{
                      textAlign: 'center',
                      padding: 36,
                      color: 'var(--text-muted)',
                    }}
                  >
                    No corporate offices found. Click "Add Corporate Office" to add one.
                  </td>
                </tr>
              ) : (
                filtered.map((office) => {
                  const officeBills = bills.filter(
                    (b) => b.officeId === office.id
                  );
                  const stats = officeBills.reduce(
                    (acc, b) => {
                      const t = calculateBillTotals(b);
                      acc.billed += t.finalTotal;
                      acc.due += t.balanceDue;
                      return acc;
                    },
                    { billed: 0, due: 0 }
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
                            <div style={{ fontWeight: 700, fontSize: 14.5 }}>
                              {office.name}
                            </div>
                            {office.gstin && (
                              <div
                                className="mono"
                                style={{
                                  fontSize: 11.5,
                                  color: 'var(--text-muted)',
                                }}
                              >
                                GSTIN: {office.gstin}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>
                          {office.contactPerson || '—'}
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            gap: 12,
                            flexWrap: 'wrap',
                            fontSize: 12,
                            color: 'var(--text-secondary)',
                            marginTop: 2,
                          }}
                        >
                          {office.phone && (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                              }}
                            >
                              <Phone size={12} /> {office.phone}
                            </span>
                          )}
                          {office.email && (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                              }}
                            >
                              <Mail size={12} /> {office.email}
                            </span>
                          )}
                        </div>
                        {office.address && (
                          <div
                            style={{
                              fontSize: 12,
                              color: 'var(--text-muted)',
                              marginTop: 2,
                            }}
                          >
                            {office.address}
                          </div>
                        )}
                      </td>
                      <td className="text-right tabular">
                        {office.defaultTiffinEstimate || 0} tiffins
                      </td>
                      <td className="text-right tabular">
                        {officeBills.length}
                      </td>
                      <td className="text-right tabular" style={{ fontWeight: 600 }}>
                        {formatCurrency(stats.billed, currencySymbol)}
                      </td>
                      <td
                        className="text-right tabular"
                        style={{
                          fontWeight: 700,
                          color:
                            stats.due > 0 ? 'var(--rose)' : 'var(--emerald)',
                        }}
                      >
                        {formatCurrency(stats.due, currencySymbol)}
                      </td>
                      <td className="text-right">
                        <div
                          style={{
                            display: 'inline-flex',
                            gap: 6,
                            alignItems: 'center',
                          }}
                        >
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
                            title="Edit Office"
                            onClick={() => onEditOffice(office)}
                          >
                            <Edit3 size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-ghost btn-icon"
                            title="Delete Office"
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
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '12px 16px',
          borderRadius: 10,
          background: 'var(--bg-surface)',
          border: '1px solid var(--border)',
          fontSize: 13,
          color: 'var(--text-secondary)',
        }}
      >
        <Building2 size={16} color="var(--accent)" />
        <span>
          <strong>Invoice Code Rule:</strong> Each office automatically takes
          the first 3 letters of its name (editable per office) to generate bills
          like <code className="mono">TCS-12-26-02</code>.
        </span>
      </div>
    </div>
  );
};
