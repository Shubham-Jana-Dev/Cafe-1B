import React, { useEffect, useState } from 'react';
import { X, Building2 } from 'lucide-react';
import { CorporateOffice } from '../types/pos';
import { deriveOfficePrefix } from '../utils/invoice';

interface OfficeModalProps {
  isOpen: boolean;
  office: CorporateOffice | null;
  onClose: () => void;
  onSave: (office: CorporateOffice) => Promise<void>;
}

export const OfficeModal: React.FC<OfficeModalProps> = ({
  isOpen,
  office,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [prefix, setPrefix] = useState('');
  const [prefixTouched, setPrefixTouched] = useState(false);
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [gstin, setGstin] = useState('');
  const [defaultTiffinEstimate, setDefaultTiffinEstimate] = useState<number>(20);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (office) {
      setName(office.name);
      setPrefix(office.prefix);
      setPrefixTouched(true);
      setContactPerson(office.contactPerson);
      setPhone(office.phone);
      setEmail(office.email);
      setAddress(office.address);
      setGstin(office.gstin);
      setDefaultTiffinEstimate(office.defaultTiffinEstimate || 20);
      setNotes(office.notes);
    } else {
      setName('');
      setPrefix('');
      setPrefixTouched(false);
      setContactPerson('');
      setPhone('');
      setEmail('');
      setAddress('');
      setGstin('');
      setDefaultTiffinEstimate(20);
      setNotes('');
    }
    setError('');
  }, [isOpen, office]);

  if (!isOpen) return null;

  const handleNameChange = (val: string) => {
    setName(val);
    if (!prefixTouched) {
      setPrefix(val.trim() ? deriveOfficePrefix(val) : '');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Corporate office name is required.');
      return;
    }
    const cleanPrefix = deriveOfficePrefix(prefix || trimmedName);
    setSaving(true);
    try {
      const now = new Date().toISOString();
      await onSave({
        id: office ? office.id : `office-${crypto.randomUUID().slice(0, 8)}`,
        name: trimmedName,
        prefix: cleanPrefix,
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
            <h3>{office ? 'Edit Corporate Office' : 'Add Corporate Office'}</h3>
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
                  borderRadius: 8,
                  fontSize: 13,
                  marginBottom: 14,
                }}
              >
                {error}
              </div>
            )}

            <div className="form-grid">
              <div className="field">
                <label>Corporate Office Name *</label>
                <input
                  className="input"
                  placeholder="e.g. TCS, Infosys, Accenture"
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  autoFocus
                />
              </div>

              <div className="field">
                <label>3-Letter Invoice Prefix *</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    className="input mono"
                    maxLength={3}
                    placeholder="TCS"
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
                <label>Contact Person</label>
                <input
                  className="input"
                  placeholder="Facility / HR Manager name"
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
                <label>Typical Daily Tiffins (14–30+)</label>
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
                <label>Office GSTIN (Optional)</label>
                <input
                  className="input mono"
                  placeholder="19AAAAA0000A1Z5"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                />
              </div>

              <div className="field span-2">
                <label>Delivery / Billing Address</label>
                <textarea
                  className="textarea"
                  rows={2}
                  placeholder="Tower, floor, tech park, city..."
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>

              <div className="field span-2">
                <label>Delivery / Billing Notes</label>
                <input
                  className="input"
                  placeholder="e.g. Gate pass required, weekly consolidated bill..."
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
                ? 'Update Office'
                : 'Save Office'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
