import React, { useEffect, useState } from 'react';
import { Layers, X } from 'lucide-react';
import { OfficeGroup } from '../types/pos';
import { deriveOfficePrefix } from '../utils/invoice';

interface GroupModalProps {
  isOpen: boolean;
  group: OfficeGroup | null;
  currencySymbol: string;
  onClose: () => void;
  onSave: (group: OfficeGroup) => Promise<void>;
}

export const GroupModal: React.FC<GroupModalProps> = ({
  isOpen,
  group,
  currencySymbol,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [prefix, setPrefix] = useState('');
  const [defaultFoodPrice, setDefaultFoodPrice] = useState(85);
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (group) {
      setName(group.name);
      setCompanyName(group.companyName);
      setPrefix(group.prefix);
      setDefaultFoodPrice(group.defaultFoodPrice);
      setDescription(group.description);
    } else {
      setName('');
      setCompanyName('');
      setPrefix('');
      setDefaultFoodPrice(85);
      setDescription('');
    }
    setError('');
  }, [isOpen, group]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Group name is required.');
      return;
    }
    const cleanCompany = companyName.trim() || name.trim();
    const cleanPrefix = deriveOfficePrefix(prefix || cleanCompany);
    setSaving(true);
    try {
      const now = new Date().toISOString();
      await onSave({
        id: group ? group.id : `grp-${crypto.randomUUID().slice(0, 8)}`,
        name: name.trim(),
        companyName: cleanCompany,
        prefix: cleanPrefix,
        defaultFoodPrice: Math.max(0, Number(defaultFoodPrice) || 0),
        description: description.trim(),
        isActive: true,
        createdAt: group ? group.createdAt : now,
        updatedAt: now,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to save group.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: 500 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Layers size={18} color="var(--accent)" />
            <h3>{group ? 'Edit Main Group' : 'Add Main Branch Group'}</h3>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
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
              <div className="field span-2">
                <label>Group Name *</label>
                <input
                  className="input"
                  placeholder="e.g. Kotak LFS Group"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="field span-2">
                <label>Parent Company Name</label>
                <input
                  className="input"
                  placeholder="e.g. KOTAK MAHINDRA LIFE INSURANCE CO. LTD"
                  value={companyName}
                  onChange={(e) => {
                    setCompanyName(e.target.value);
                    if (!group && !prefix) {
                      setPrefix(deriveOfficePrefix(e.target.value));
                    }
                  }}
                />
              </div>
              <div className="field">
                <label>Default 3-Letter Prefix</label>
                <input
                  className="input mono"
                  maxLength={3}
                  value={prefix}
                  onChange={(e) =>
                    setPrefix(
                      e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
                    )
                  }
                />
              </div>
              <div className="field">
                <label>Default Food Price ({currencySymbol})</label>
                <input
                  className="input tabular"
                  type="number"
                  min={0}
                  step="any"
                  value={defaultFoodPrice}
                  onChange={(e) => setDefaultFoodPrice(Number(e.target.value))}
                />
              </div>
              <div className="field span-2">
                <label>Description</label>
                <input
                  className="input"
                  placeholder="Notes about this client group..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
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
              {saving ? 'Saving...' : 'Save Group'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
