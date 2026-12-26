import React, { useEffect, useState } from 'react';
import {
  Download,
  Plus,
  RotateCcw,
  Save,
  Utensils,
  Building,
  Database,
} from 'lucide-react';
import {
  BusinessSettings,
  MealCategory,
  MealOption,
} from '../types/pos';
import { exportDatabaseBackup } from '../api/posApi';
import { getLocalTodayIso } from '../utils/invoice';
import cafeStampImg from '../assets/cafe-1b-stamp.png';
import proprietorSigImg from '../assets/proprietor-signature.png';

interface SettingsViewProps {
  mealOptions: MealOption[];
  settings: BusinessSettings;
  onSaveMealOptions: (options: MealOption[]) => Promise<void>;
  onSaveSettings: (settings: BusinessSettings) => Promise<void>;
  onResetDemo: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  mealOptions,
  settings,
  onSaveMealOptions,
  onSaveSettings,
  onResetDemo,
}) => {
  const [localMeals, setLocalMeals] = useState<MealOption[]>(mealOptions);
  const [localSettings, setLocalSettings] = useState<BusinessSettings>(settings);
  const [newMealName, setNewMealName] = useState('');
  const [newMealPrice, setNewMealPrice] = useState(80);
  const [newMealDesc, setNewMealDesc] = useState('');
  const [newMealCategory, setNewMealCategory] = useState<MealCategory>('meal');
  const [savingMeals, setSavingMeals] = useState(false);
  const [savingBiz, setSavingBiz] = useState(false);

  useEffect(() => {
    setLocalMeals(mealOptions);
  }, [mealOptions]);

  useEffect(() => {
    setLocalSettings(settings);
  }, [settings]);

  const updateMeal = (id: string, patch: Partial<MealOption>) => {
    setLocalMeals((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...patch } : m))
    );
  };

  const handleSaveMeals = async () => {
    setSavingMeals(true);
    try {
      await onSaveMealOptions(localMeals);
    } finally {
      setSavingMeals(false);
    }
  };

  const handleAddMealOption = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMealName.trim()) return;
    const newOpt: MealOption = {
      id: `meal-${crypto.randomUUID().slice(0, 6)}`,
      name: newMealName.trim(),
      description: newMealDesc.trim(),
      defaultPrice: Math.max(0, Number(newMealPrice) || 0),
      category: newMealCategory,
      isActive: true,
      sortOrder: localMeals.length + 1,
    };
    const updated = [...localMeals, newOpt];
    setLocalMeals(updated);
    await onSaveMealOptions(updated);
    setNewMealName('');
    setNewMealDesc('');
    setNewMealPrice(80);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBiz(true);
    try {
      await onSaveSettings(localSettings);
    } finally {
      setSavingBiz(false);
    }
  };

  const handleExportJson = async () => {
    const snapshot = await exportDatabaseBackup();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cafe-1b-pos-backup-${getLocalTodayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Meal Options & Pricing */}
      <div className="card">
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Utensils size={17} color="var(--accent)" />
            <h2>Meal Options & Default Tiffin Pricing</h2>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={savingMeals}
            onClick={handleSaveMeals}
          >
            <Save size={14} />
            {savingMeals ? 'Saving...' : 'Save Menu Prices'}
          </button>
        </div>

        <div className="card-body">
          <div className="table-wrap desktop-only-table" style={{ marginBottom: 20 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Option Name</th>
                  <th>Description</th>
                  <th style={{ width: 150 }}>
                    Default Price ({localSettings.currencySymbol})
                  </th>
                  <th style={{ width: 110 }}>Active</th>
                </tr>
              </thead>
              <tbody>
                {localMeals.map((meal) => (
                  <tr key={meal.id}>
                    <td>
                      <input
                        className="input"
                        value={meal.name}
                        onChange={(e) =>
                          updateMeal(meal.id, { name: e.target.value })
                        }
                      />
                    </td>
                    <td>
                      <input
                        className="input"
                        value={meal.description}
                        onChange={(e) =>
                          updateMeal(meal.id, { description: e.target.value })
                        }
                      />
                    </td>
                    <td>
                      <input
                        className="input tabular"
                        type="number"
                        min={0}
                        step="any"
                        value={meal.defaultPrice}
                        onChange={(e) =>
                          updateMeal(meal.id, {
                            defaultPrice: Math.max(
                              0,
                              Number(e.target.value) || 0
                            ),
                          })
                        }
                      />
                    </td>
                    <td>
                      <label
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: 13,
                          cursor: 'pointer',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={meal.isActive}
                          onChange={(e) =>
                            updateMeal(meal.id, { isActive: e.target.checked })
                          }
                        />
                        {meal.isActive ? 'Shown' : 'Hidden'}
                      </label>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mobile-card-list" style={{ padding: 0, marginBottom: 16 }}>
            {localMeals.map((meal) => (
              <div key={meal.id} className="mobile-card">
                <div className="field">
                  <label>Option Name</label>
                  <input
                    className="input"
                    value={meal.name}
                    onChange={(e) =>
                      updateMeal(meal.id, { name: e.target.value })
                    }
                  />
                </div>
                <div className="field">
                  <label>Description</label>
                  <input
                    className="input"
                    value={meal.description}
                    onChange={(e) =>
                      updateMeal(meal.id, { description: e.target.value })
                    }
                  />
                </div>
                <div className="form-grid">
                  <div className="field">
                    <label>Default Price ({localSettings.currencySymbol})</label>
                    <input
                      className="input tabular"
                      type="number"
                      min={0}
                      step="any"
                      value={meal.defaultPrice}
                      onChange={(e) =>
                        updateMeal(meal.id, {
                          defaultPrice: Math.max(
                            0,
                            Number(e.target.value) || 0
                          ),
                        })
                      }
                    />
                  </div>
                  <div className="field" style={{ justifyContent: 'flex-end' }}>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        fontSize: 13.5,
                        cursor: 'pointer',
                        padding: '8px 0',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={meal.isActive}
                        onChange={(e) =>
                          updateMeal(meal.id, { isActive: e.target.checked })
                        }
                      />
                      {meal.isActive ? 'Active (Shown)' : 'Hidden'}
                    </label>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddMealOption}
            style={{
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border)',
              borderRadius: 0,
              padding: 14,
            }}
          >
            <div
              style={{
                fontSize: 13,
                fontWeight: 700,
                marginBottom: 10,
              }}
            >
              Add Another Meal / Tiffin Option (Optional)
            </div>
            <div className="form-grid-4">
              <div className="field">
                <label>Option Name</label>
                <input
                  className="input"
                  placeholder="e.g. Executive Thali"
                  value={newMealName}
                  onChange={(e) => setNewMealName(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Description</label>
                <input
                  className="input"
                  placeholder="Items included..."
                  value={newMealDesc}
                  onChange={(e) => setNewMealDesc(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Price ({localSettings.currencySymbol})</label>
                <input
                  className="input tabular"
                  type="number"
                  min={0}
                  value={newMealPrice}
                  onChange={(e) => setNewMealPrice(Number(e.target.value))}
                />
              </div>
              <div className="field" style={{ justifyContent: 'flex-end' }}>
                <label>Category</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <select
                    className="select"
                    value={newMealCategory}
                    onChange={(e) =>
                      setNewMealCategory(e.target.value as MealCategory)
                    }
                  >
                    <option value="meal">Meal</option>
                    <option value="snacks">Snacks</option>
                    <option value="addon">Add-on</option>
                  </select>
                  <button type="submit" className="btn btn-secondary">
                    <Plus size={15} /> Add
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* Cafe 1B Business & Invoice Payment Info */}
      <form className="card" onSubmit={handleSaveSettings}>
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Building size={17} color="var(--accent)" />
            <h2>Cafe 1B Business & Invoice Payment Details</h2>
          </div>
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={savingBiz}
          >
            <Save size={14} />
            {savingBiz ? 'Saving...' : 'Save Business Settings'}
          </button>
        </div>

        <div className="card-body">
          <div className="form-grid">
            <div className="field">
              <label>POS / Brand Name</label>
              <input
                className="input"
                value={localSettings.businessName}
                onChange={(e) =>
                  setLocalSettings({
                    ...localSettings,
                    businessName: e.target.value,
                  })
                }
              />
            </div>
            <div className="field">
              <label>Tagline</label>
              <input
                className="input"
                value={localSettings.tagline}
                onChange={(e) =>
                  setLocalSettings({ ...localSettings, tagline: e.target.value })
                }
              />
            </div>
            <div className="field">
              <label>Phone</label>
              <input
                className="input"
                value={localSettings.phone}
                onChange={(e) =>
                  setLocalSettings({ ...localSettings, phone: e.target.value })
                }
              />
            </div>
            <div className="field">
              <label>Email</label>
              <input
                className="input"
                value={localSettings.email}
                onChange={(e) =>
                  setLocalSettings({ ...localSettings, email: e.target.value })
                }
              />
            </div>
            <div className="field">
              <label>UPI ID (shown on invoices & reminders)</label>
              <input
                className="input mono"
                value={localSettings.upiId}
                onChange={(e) =>
                  setLocalSettings({ ...localSettings, upiId: e.target.value })
                }
              />
            </div>
            <div className="field">
              <label>Bank Account Details</label>
              <input
                className="input"
                value={localSettings.bankDetails}
                onChange={(e) =>
                  setLocalSettings({
                    ...localSettings,
                    bankDetails: e.target.value,
                  })
                }
              />
            </div>
            <div className="field">
              <div className="form-grid">
                <div className="field">
                  <label>PAN NO</label>
                  <input
                    className="input mono"
                    placeholder="AKPPG9391P"
                    value={localSettings.pan || ''}
                    onChange={(e) =>
                      setLocalSettings({
                        ...localSettings,
                        pan: e.target.value.toUpperCase(),
                      })
                    }
                  />
                </div>
                <div className="field">
                  <label>GSTIN NO</label>
                  <input
                    className="input mono"
                    placeholder="NOT APPLICABLE"
                    value={localSettings.gstin}
                    onChange={(e) =>
                      setLocalSettings({
                        ...localSettings,
                        gstin: e.target.value.toUpperCase(),
                      })
                    }
                  />
                </div>
              </div>
            </div>
            <div className="field">
              <div className="form-grid">
                <div className="field">
                  <label>Currency Symbol</label>
                  <input
                    className="input"
                    value={localSettings.currencySymbol}
                    onChange={(e) =>
                      setLocalSettings({
                        ...localSettings,
                        currencySymbol: e.target.value || '₹',
                      })
                    }
                  />
                </div>
                <div className="field">
                  <label>Default Due Days</label>
                  <input
                    className="input tabular"
                    type="number"
                    min={0}
                    value={localSettings.defaultPaymentTermsDays}
                    onChange={(e) =>
                      setLocalSettings({
                        ...localSettings,
                        defaultPaymentTermsDays: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>
              </div>
            </div>
            <div className="field span-2">
              <label>Cafe Address</label>
              <input
                className="input"
                value={localSettings.address}
                onChange={(e) =>
                  setLocalSettings({ ...localSettings, address: e.target.value })
                }
              />
            </div>
            <div className="field span-2">
              <label>Default Invoice Footer Note</label>
              <textarea
                className="textarea"
                rows={2}
                value={localSettings.invoiceFooterNote}
                onChange={(e) =>
                  setLocalSettings({
                    ...localSettings,
                    invoiceFooterNote: e.target.value,
                  })
                }
              />
            </div>

            <div className="field span-2">
              <label>Authorized Proprietor Stamp &amp; Signature (Used on Bills)</label>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                  flexWrap: 'wrap',
                  padding: '14px 16px',
                  borderRadius: 0,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-subtle)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
                  <div
                    style={{
                      background: '#fff',
                      border: '1px dashed var(--border-strong)',
                      borderRadius: 0,
                      padding: '8px 14px',
                    }}
                  >
                    <div className="invoice-stamp-box" style={{ width: 165 }}>
                      {localSettings.showStampOnBills !== false && (
                        <img
                          src={localSettings.customStampDataUrl || cafeStampImg}
                          alt="Cafe 1B Proprietor Stamp"
                          className="invoice-stamp-img"
                        />
                      )}
                      {localSettings.showSignatureOnBills !== false && (
                        <img
                          src={
                            localSettings.customSignatureDataUrl ||
                            proprietorSigImg
                          }
                          alt="Proprietor Signature"
                          className={
                            localSettings.showStampOnBills !== false
                              ? 'invoice-signature-overlay'
                              : 'invoice-signature-standalone'
                          }
                        />
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 }}>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={localSettings.showStampOnBills !== false}
                        onChange={(e) =>
                          setLocalSettings({
                            ...localSettings,
                            showStampOnBills: e.target.checked,
                          })
                        }
                      />
                      Include Cafe 1B / Proprietor Stamp on bills
                    </label>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={localSettings.showSignatureOnBills !== false}
                        onChange={(e) =>
                          setLocalSettings({
                            ...localSettings,
                            showSignatureOnBills: e.target.checked,
                          })
                        }
                      />
                      Include Proprietor Signature inside stamp on bills
                    </label>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Authentic transparent PNG signature layered cleanly inside the Cafe 1B Proprietor stamp
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </form>

      {/* MySQL + Flask Controls */}
      <div className="card">
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Database size={17} color="var(--accent)" />
            <h2>MySQL Database &amp; Flask Backend Backup</h2>
          </div>
        </div>
        <div
          className="card-body"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
            All groups, branches, tiffin prices, and bills are stored in{' '}
            <strong>MySQL</strong> (<code className="mono">cafe_1b_pos</code>)
            via the <strong>Flask</strong> REST API.
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleExportJson}
            >
              <Download size={15} />
              Export JSON Backup
            </button>
            <button
              type="button"
              className="btn btn-danger-ghost"
              style={{ border: '1px solid var(--rose-border)' }}
              onClick={onResetDemo}
            >
              <RotateCcw size={15} />
              Reset Demo Data
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
