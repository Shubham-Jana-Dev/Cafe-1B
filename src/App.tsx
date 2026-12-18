import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  FilePlus2,
  LayoutDashboard,
  Receipt,
  Settings,
} from 'lucide-react';
import {
  Bill,
  BillStatus,
  BusinessSettings,
  CorporateOffice,
  MealOption,
} from './types/pos';
import {
  initializePosDb,
  removeBill,
  removeOffice,
  resetDemoDatabase,
  saveBill,
  saveMealOptions,
  saveOffice,
  saveSettings,
} from './db/indexedDb';
import { DEFAULT_MEAL_OPTIONS, DEFAULT_SETTINGS } from './data/seedData';
import { calculateBillTotals } from './utils/invoice';
import { DashboardView } from './components/DashboardView';
import { BillBuilderView } from './components/BillBuilderView';
import { BillsLedgerView } from './components/BillsLedgerView';
import { OfficesView } from './components/OfficesView';
import { SettingsView } from './components/SettingsView';
import { OfficeModal } from './components/OfficeModal';
import { InvoiceModal } from './components/InvoiceModal';
import { PaymentModal } from './components/PaymentModal';

type NavTab = 'dashboard' | 'builder' | 'bills' | 'offices' | 'settings';

export function App() {
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');

  const [offices, setOffices] = useState<CorporateOffice[]>([]);
  const [mealOptions, setMealOptions] =
    useState<MealOption[]>(DEFAULT_MEAL_OPTIONS);
  const [bills, setBills] = useState<Bill[]>([]);
  const [settings, setSettings] = useState<BusinessSettings>(DEFAULT_SETTINGS);

  const [editingBill, setEditingBill] = useState<Bill | null>(null);
  const [builderOfficeId, setBuilderOfficeId] = useState<string | null>(null);

  const [officeModalOpen, setOfficeModalOpen] = useState(false);
  const [editingOffice, setEditingOffice] = useState<CorporateOffice | null>(
    null
  );
  const [previewBill, setPreviewBill] = useState<Bill | null>(null);
  const [paymentBill, setPaymentBill] = useState<Bill | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 3000);
  };

  useEffect(() => {
    let mounted = true;
    initializePosDb()
      .then((snap) => {
        if (!mounted) return;
        setOffices(snap.offices);
        setMealOptions(snap.mealOptions);
        setBills(snap.bills);
        setSettings(snap.settings);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const unpaidBillsCount = useMemo(
    () =>
      bills.filter(
        (b) => calculateBillTotals(b).balanceDue > 0 && b.status !== 'draft'
      ).length,
    [bills]
  );

  const handleOpenNewBill = (officeId?: string) => {
    setEditingBill(null);
    setBuilderOfficeId(officeId || null);
    setActiveTab('builder');
  };

  const handleEditBill = (bill: Bill) => {
    setEditingBill(bill);
    setBuilderOfficeId(bill.officeId);
    setActiveTab('builder');
  };

  const handleSaveBill = async (bill: Bill, openPreviewAfter: boolean) => {
    await saveBill(bill);
    setBills((prev) => {
      const exists = prev.some((b) => b.id === bill.id);
      const next = exists
        ? prev.map((b) => (b.id === bill.id ? bill : b))
        : [bill, ...prev];
      return next.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    });
    showToast(
      editingBill
        ? `Updated bill ${bill.invoiceNumber}`
        : `Generated bill ${bill.invoiceNumber}`
    );
    setEditingBill(null);
    if (openPreviewAfter) {
      setPreviewBill(bill);
      setActiveTab('bills');
    } else {
      setActiveTab('bills');
    }
  };

  const handleDeleteBill = async (bill: Bill) => {
    if (
      !window.confirm(
        `Delete bill ${bill.invoiceNumber} for ${bill.officeNameSnapshot}?`
      )
    ) {
      return;
    }
    await removeBill(bill.id);
    setBills((prev) => prev.filter((b) => b.id !== bill.id));
    showToast(`Deleted bill ${bill.invoiceNumber}`);
  };

  const handleSavePayment = async (
    bill: Bill,
    newAmountPaid: number,
    newStatus: BillStatus
  ) => {
    const updated: Bill = {
      ...bill,
      amountPaid: newAmountPaid,
      status: newStatus,
      updatedAt: new Date().toISOString(),
    };
    await saveBill(updated);
    setBills((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    showToast(`Payment saved for ${bill.invoiceNumber}`);
  };

  const handleSaveOffice = async (office: CorporateOffice) => {
    await saveOffice(office);
    setOffices((prev) => {
      const exists = prev.some((o) => o.id === office.id);
      return exists
        ? prev.map((o) => (o.id === office.id ? office : o))
        : [...prev, office];
    });
    if (activeTab === 'builder' && !editingBill) {
      setBuilderOfficeId(office.id);
    }
    showToast(`Saved office ${office.name} (${office.prefix})`);
  };

  const handleDeleteOffice = async (office: CorporateOffice) => {
    const hasBills = bills.some((b) => b.officeId === office.id);
    const msg = hasBills
      ? `${office.name} has existing bills. Existing bills will keep their invoice history, but the office will be removed from the directory. Continue?`
      : `Delete corporate office "${office.name}"?`;
    if (!window.confirm(msg)) return;
    await removeOffice(office.id);
    setOffices((prev) => prev.filter((o) => o.id !== office.id));
    showToast(`Removed office ${office.name}`);
  };

  const handleUpdateMealOptionPrice = async (
    mealOptionId: string,
    newPrice: number
  ) => {
    const updated = mealOptions.map((m) =>
      m.id === mealOptionId ? { ...m, defaultPrice: newPrice } : m
    );
    await saveMealOptions(updated);
    setMealOptions(updated);
    showToast('Updated default meal price');
  };

  const handleSaveMealOptions = async (options: MealOption[]) => {
    await saveMealOptions(options);
    setMealOptions(options);
    showToast('Menu pricing saved to IndexedDB');
  };

  const handleSaveSettings = async (nextSettings: BusinessSettings) => {
    await saveSettings(nextSettings);
    setSettings(nextSettings);
    showToast('Business settings saved');
  };

  const handleResetDemo = async () => {
    if (
      !window.confirm(
        'Reset IndexedDB to default Cafe 1B POS demo offices, menu prices, and sample bills?'
      )
    ) {
      return;
    }
    const snap = await resetDemoDatabase();
    setOffices(snap.offices);
    setMealOptions(snap.mealOptions);
    setBills(snap.bills);
    setSettings(snap.settings);
    setEditingBill(null);
    showToast('Demo data restored');
  };

  const headerMeta: Record<NavTab, { title: string; subtitle: string }> = {
    dashboard: {
      title: 'Dashboard & Pending Dues',
      subtitle:
        'Track bulk corporate tiffin deliveries, pending office dues, and recent invoices',
    },
    builder: {
      title: editingBill
        ? `Edit Bill — ${editingBill.invoiceNumber}`
        : 'New Corporate Tiffin Bill',
      subtitle:
        'Select office, adjust Regular / Special / Snacks counts & prices, and generate invoice',
    },
    bills: {
      title: 'All Bills & Dues Ledger',
      subtitle:
        'Search, edit, print invoices, copy dues reminders, and record office payments',
    },
    offices: {
      title: 'Corporate Offices Directory',
      subtitle:
        'Manage client offices, 3-letter invoice prefixes, contacts, and outstanding dues',
    },
    settings: {
      title: 'Menu Pricing & Cafe 1B Settings',
      subtitle:
        'Configure Regular Meal, Special Meal, Snacks pricing, payment UPI/Bank info & IndexedDB backup',
    },
  };

  if (loading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 15,
          color: 'var(--text-secondary)',
        }}
      >
        Loading Cafe 1B POS (IndexedDB)...
      </div>
    );
  }

  return (
    <div className="app-shell">
      {/* Sidebar */}
      <aside className="sidebar no-print">
        <div>
          <div className="brand-box">
            <div className="brand-logo">1B</div>
            <div>
              <div className="brand-title">{settings.businessName}</div>
              <div className="brand-sub">Tiffin Courier Billing</div>
            </div>
          </div>

          <nav className="nav-list">
            <button
              type="button"
              className={`nav-btn ${activeTab === 'dashboard' ? 'active' : ''}`}
              onClick={() => setActiveTab('dashboard')}
            >
              <LayoutDashboard size={18} />
              Dashboard & Dues
            </button>

            <button
              type="button"
              className={`nav-btn ${activeTab === 'builder' ? 'active' : ''}`}
              onClick={() => handleOpenNewBill()}
            >
              <FilePlus2 size={18} />
              {editingBill ? 'Edit Bill' : 'Generate Bill'}
            </button>

            <button
              type="button"
              className={`nav-btn ${activeTab === 'bills' ? 'active' : ''}`}
              onClick={() => setActiveTab('bills')}
            >
              <Receipt size={18} />
              Bills & Invoices
              {unpaidBillsCount > 0 && (
                <span className="nav-badge">{unpaidBillsCount} due</span>
              )}
            </button>

            <button
              type="button"
              className={`nav-btn ${activeTab === 'offices' ? 'active' : ''}`}
              onClick={() => setActiveTab('offices')}
            >
              <Building2 size={18} />
              Corporate Offices
            </button>

            <button
              type="button"
              className={`nav-btn ${activeTab === 'settings' ? 'active' : ''}`}
              onClick={() => setActiveTab('settings')}
            >
              <Settings size={18} />
              Menu & Settings
            </button>
          </nav>
        </div>

        <div className="sidebar-footer">
          <strong>IndexedDB Offline Demo</strong>
          Invoice format: <span className="mono">OFC-MM-YY-NN</span>
          <div style={{ marginTop: 4, fontSize: 11 }}>
            e.g. <span className="mono">TCS-12-26-02</span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="main-area no-print">
        <header className="topbar">
          <div className="topbar-title">
            <h1>{headerMeta[activeTab].title}</h1>
            <p>{headerMeta[activeTab].subtitle}</p>
          </div>
          <div className="topbar-actions">
            {activeTab !== 'offices' && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setEditingOffice(null);
                  setOfficeModalOpen(true);
                }}
              >
                <Building2 size={15} />
                + Office
              </button>
            )}
            {activeTab !== 'builder' && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleOpenNewBill()}
              >
                <FilePlus2 size={16} />
                New Tiffin Bill
              </button>
            )}
          </div>
        </header>

        <main className="page-content">
          {activeTab === 'dashboard' && (
            <DashboardView
              bills={bills}
              offices={offices}
              currencySymbol={settings.currencySymbol}
              onNewBill={handleOpenNewBill}
              onEditBill={handleEditBill}
              onPreviewBill={setPreviewBill}
              onRecordPayment={setPaymentBill}
              onNavigateTab={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'builder' && (
            <BillBuilderView
              offices={offices}
              mealOptions={mealOptions}
              existingBills={bills}
              editingBill={editingBill}
              preselectedOfficeId={builderOfficeId}
              defaultPaymentTermsDays={settings.defaultPaymentTermsDays}
              currencySymbol={settings.currencySymbol}
              onSaveBill={handleSaveBill}
              onCancelEdit={() => {
                setEditingBill(null);
                setActiveTab('bills');
              }}
              onOpenNewOfficeModal={() => {
                setEditingOffice(null);
                setOfficeModalOpen(true);
              }}
              onUpdateMealOptionPrice={handleUpdateMealOptionPrice}
            />
          )}

          {activeTab === 'bills' && (
            <BillsLedgerView
              bills={bills}
              offices={offices}
              settings={settings}
              onNewBill={() => handleOpenNewBill()}
              onEditBill={handleEditBill}
              onPreviewBill={setPreviewBill}
              onRecordPayment={setPaymentBill}
              onDeleteBill={handleDeleteBill}
            />
          )}

          {activeTab === 'offices' && (
            <OfficesView
              offices={offices}
              bills={bills}
              currencySymbol={settings.currencySymbol}
              onAddOffice={() => {
                setEditingOffice(null);
                setOfficeModalOpen(true);
              }}
              onEditOffice={(office) => {
                setEditingOffice(office);
                setOfficeModalOpen(true);
              }}
              onDeleteOffice={handleDeleteOffice}
              onNewBillForOffice={(officeId) => handleOpenNewBill(officeId)}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              mealOptions={mealOptions}
              settings={settings}
              onSaveMealOptions={handleSaveMealOptions}
              onSaveSettings={handleSaveSettings}
              onResetDemo={handleResetDemo}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <OfficeModal
        isOpen={officeModalOpen}
        office={editingOffice}
        onClose={() => setOfficeModalOpen(false)}
        onSave={handleSaveOffice}
      />

      <InvoiceModal
        bill={previewBill}
        office={offices.find((o) => o.id === previewBill?.officeId)}
        settings={settings}
        onClose={() => setPreviewBill(null)}
        onEdit={handleEditBill}
        onRecordPayment={setPaymentBill}
      />

      <PaymentModal
        bill={paymentBill}
        currencySymbol={settings.currencySymbol}
        onClose={() => setPaymentBill(null)}
        onSavePayment={handleSavePayment}
      />

      {toast && (
        <div className="toast no-print">
          <CheckCircle2 size={17} color="#34d399" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default App;
