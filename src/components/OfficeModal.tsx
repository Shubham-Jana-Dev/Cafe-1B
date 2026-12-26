import React, { useEffect, useState } from 'react';
import { X, Building2 } from 'lucide-react';
import { CorporateOffice, OfficeGroup } from '../types/pos';
import { deriveOfficePrefix } from '../utils/invoice';

interface OfficeModalProps {
  isOpen: boolean;
  office: CorporateOffice | null;
  groups: OfficeGroup[];
  currencySymbol: string;
  onClose: () => void;
  onSave: (office: CorporateOffice) => Promise<void>;
}

export const OfficeModal: React.FC<OfficeModalProps> = ({
  isOpen,
  office,
  groups,
  currencySymbol,
  onClose,
  onSave,
}) => {
  const [groupId, setGroupId] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [name, setName] = useState('');
  const [prefix, setPrefix] = useState('');
  const [prefixTouched, setPrefixTouched] = useState(false);
  const [foodPrice, setFoodPrice] = useState<number>(85);
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [gstin, setGstin] = useState('');
  const [defaultTiffinEstimate, setDefaultTiffinEstimate] = useState<number>(14);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (office) {
      setGroupId(office.groupId || '');
      setCompanyName(office.companyName || '');
      setName(office.name);
      setPrefix(office.prefix);
      setPrefixTouched(true);
      setFoodPrice(office.foodPrice || 85);
      setContactPerson(office.contactPerson);
      setPhone(office.phone);
      setEmail(office.email);
      setAddress(office.address);
      setGstin(office.gstin);
      setDefaultTiffinEstimate(office.defaultTiffinEstimate || 14);
      setNotes(office.notes);
    } else {
      const defaultGrp = groups[0];
      setGroupId(defaultGrp?.id || '');
      setCompanyName(defaultGrp?.companyName || '');
      setName('');
      setPrefix(defaultGrp?.prefix || '');
      setPrefixTouched(Boolean(defaultGrp?.prefix));
      setFoodPrice(defaultGrp?.defaultFoodPrice ?? 85);
      setContactPerson('');
      setPhone('');
      setEmail('');
      setAddress('');
      setGstin('');
      setDefaultTiffinEstimate(14);
      setNotes('');
    }
    setError('');
  }, [isOpen, office, groups]);

  if (!isOpen) return null;

  const handleGroupChange = (nextGroupId: string) => {
    setGroupId(nextGroupId);
    const grp = groups.find((g) => g.id === nextGroupId);
    if (grp) {
      setCompanyName(grp.companyName);
      setFoodPrice(grp.defaultFoodPrice);
      if (!office) {
        setPrefix(grp.prefix);
        setPrefixTouched(true);
      }
    }
  };

  const handleNameChange = (val: string) => {
    setName(val);
    if (!prefixTouched && !groupId) {
      setPrefix(val.trim() ? deriveOfficePrefix(val) : '');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Branch / Office name is required.');
      return;
    }
    const selectedGrp = groups.find((g) => g.id === groupId);
    const cleanPrefix = deriveOfficePrefix(
      prefix || companyName || trimmedName
    );
    setSaving(true);
    try {
      const now = new Date().toISOString();
      await onSave({
        id: office ? office.id : `office-${crypto.randomUUID().slice(0, 8)}`,
        groupId: selectedGrp?.id || '',
        groupName: selectedGrp?.name || '',
        companyName: companyName.trim() || trimmedName,
        name: trimmedName,
        prefix: cleanPrefix,
        foodPrice: Math.max(0, Number(foodPrice) || 0),
        contactPerson: contactPerson.trim(),
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        gstin: gstin.trim().toUpperCase(),
        defaultTiffinEstimate: Math.max(0, Number(defaultTiffinEstimate) || 0),
        notes: notes.trim(),
        isActive: office ? office.isActive : true,
        createdAt: office ? office.createdAt : now,
        updatedAt: now,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to save branch.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Building2 size={18} color="var(--accent)" />
            <h3>{office ? 'Edit Branch / Office' : 'Add Branch / Corporate Office'}</h3>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'contents' }}>
          <div className="modal-body">
            {error && (
              <div
                style={{
                  background: 'var(--rose-soft)',
                  color: 'var(--rose)',
                  border: '1px solid var(--rose-border)',
                  padding: '9px 12px',
                  borderRadius: 0,
                  fontSize: 13,
                  marginBottom: 14,
                }}
              >
                {error}
              </div>
            )}

            <div className="form-grid">
              <div className="field">
                <label>Main Branch Group</label>
                <select
                  className="select"
                  value={groupId}
                  onChange={(e) => handleGroupChange(e.target.value)}
                >
                  <option value="">Standalone / No Group</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({currencySymbol}
                      {g.defaultFoodPrice})
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label>Company Name</label>
                <input
                  className="input"
                  placeholder="e.g. KOTAK MAHINDRA LIFE INSURANCE CO. LTD"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                />
              </div>

              <div className="field">
                <label>Branch / Customer Name *</label>
                <input
                  className="input"
                  placeholder="e.g. BANSDRONI, BEHALA, CORPORATE HOUSE"
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  autoFocus
                />
              </div>

              <div className="field">
                <label>Branch Food Price ({currencySymbol}) *</label>
                <input
                  className="input tabular"
                  type="number"
                  min={0}
                  step="any"
                  value={foodPrice}
                  onChange={(e) => setFoodPrice(Number(e.target.value))}
                />
              </div>

              <div className="field">
                <label>3-Letter Invoice Prefix *</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    className="input mono"
                    maxLength={3}
                    placeholder="KOT"
                    value={prefix}
                    onChange={(e) => {
                      setPrefixTouched(true);
                      setPrefix(
                        e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
                      );
                    }}
                  />
                  <span className="prefix-pill">
                    {prefix ? deriveOfficePrefix(prefix) : 'OFC'}-12-26-01
                  </span>
                </div>
              </div>

              <div className="field">
                <label>Typical Daily Tiffins</label>
                <input
                  className="input tabular"
                  type="number"
                  min={0}
                  value={defaultTiffinEstimate}
                  onChange={(e) =>
                    setDefaultTiffinEstimate(Number(e.target.value))
                  }
                />
              </div>

              <div className="field">
                <label>Contact Person</label>
                <input
                  className="input"
                  placeholder="Facility / Branch Manager name"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                />
              </div>

              <div className="field">
                <label>Phone / WhatsApp</label>
                <input
                  className="input"
                  placeholder="+91 98..."
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>

              <div className="field">
                <label>Billing Email</label>
                <input
                  className="input"
                  type="email"
                  placeholder="accounts@office.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="field">
                <label>GSTIN (Optional)</label>
                <input
                  className="input mono"
                  placeholder="Optional"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                />
              </div>

              <div className="field span-2">
                <label>Branch Delivery Address</label>
                <textarea
                  className="textarea"
                  rows={2}
                  placeholder="Tower, floor, street, Kolkata..."
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>

              <div className="field span-2">
                <label>Delivery / Billing Notes</label>
                <input
                  className="input"
                  placeholder="e.g. Weekly consolidated bill..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving
                ? 'Saving...'
                : office
                ? 'Update Branch'
                : 'Save Branch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
