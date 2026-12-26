import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Building2,
  CheckCircle2,
  FilePlus2,
  LayoutDashboard,
  Receipt,
  RefreshCw,
  Settings,
} from 'lucide-react';
import {
  Bill,
  BillStatus,
  BusinessSettings,
  CorporateOffice,
  MealOption,
  OfficeGroup,
  PaymentTransaction,
} from './types/pos';
import {
  initializePosDb,
  recordPaymentTransaction,
  removeBill,
  removeOffice,
  removeTransaction,
  resetDemoDatabase,
  saveBill,
  saveGroup,
  saveMealOptions,
  saveOffice,
  saveSettings,
  updateBillPayment,
} from './api/posApi';
import { DEFAULT_MEAL_OPTIONS, DEFAULT_SETTINGS } from './data/seedData';
import { calculateBillTotals } from './utils/invoice';
import { DashboardView } from './components/DashboardView';
import { BillBuilderView } from './components/BillBuilderView';
import { BillsLedgerView } from './components/BillsLedgerView';
import { TransactionsView } from './components/TransactionsView';
import { OfficesView } from './components/OfficesView';
import { SettingsView } from './components/SettingsView';
import { OfficeModal } from './components/OfficeModal';
import { GroupModal } from './components/GroupModal';
import { InvoiceModal } from './components/InvoiceModal';
import { CombinedDueModal } from './components/CombinedDueModal';
import { PaymentModal } from './components/PaymentModal';
import { CafeLogo } from './components/CafeLogo';

type NavTab =
  | 'dashboard'
  | 'builder'
  | 'bills'
  | 'transactions'
  | 'offices'
  | 'settings';

export function App() {
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');

  const [groups, setGroups] = useState<OfficeGroup[]>([]);
  const [offices, setOffices] = useState<CorporateOffice[]>([]);
  const [mealOptions, setMealOptions] =
    useState<MealOption[]>(DEFAULT_MEAL_OPTIONS);
  const [bills, setBills] = useState<Bill[]>([]);
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [settings, setSettings] = useState<BusinessSettings>(DEFAULT_SETTINGS);

  const [editingBill, setEditingBill] = useState<Bill | null>(null);
  const [builderOfficeId, setBuilderOfficeId] = useState<string | null>(null);

  const [officeModalOpen, setOfficeModalOpen] = useState(false);
  const [editingOffice, setEditingOffice] = useState<CorporateOffice | null>(
    null
  );
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<OfficeGroup | null>(null);

  const [previewBill, setPreviewBill] = useState<Bill | null>(null);
  const [combinedDueBills, setCombinedDueBills] = useState<Bill[] | null>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentBill, setPaymentBill] = useState<Bill | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const handleOpenCombinedDueForBranch = (officeId: string) => {
    const unpaidBranchBills = bills.filter(
      (b) => b.officeId === officeId && calculateBillTotals(b).balanceDue > 0
    );
    if (unpaidBranchBills.length === 0) {
      showToast('No pending unpaid bills found for this branch.');
      return;
    }
    setCombinedDueBills(unpaidBranchBills);
  };

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 3000);
  };

  const loadFromBackend = useCallback(async () => {
    setLoading(true);
    setApiError(null);
    try {
      const snap = await initializePosDb();
      setGroups(snap.groups || []);
      setOffices(snap.offices || []);
      setMealOptions(snap.mealOptions || DEFAULT_MEAL_OPTIONS);
      setBills(snap.bills || []);
      setTransactions(snap.transactions || []);
      setSettings(snap.settings || DEFAULT_SETTINGS);
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : 'Failed to connect to Flask + MySQL backend.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFromBackend();
  }, [loadFromBackend]);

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

  const handleSaveBills = async (billsToSave: Bill[], openPreviewAfter: boolean) => {
    for (const bill of billsToSave) {
      await saveBill(bill);
    }
    const savedIds = new Set(billsToSave.map((b) => b.id));
    setBills((prev) => {
      const remaining = prev.filter((b) => !savedIds.has(b.id));
      return [...billsToSave, ...remaining].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
    });
    if (editingBill) {
      showToast(`Updated bill ${billsToSave[0].invoiceNumber}`);
    } else if (billsToSave.length > 1) {
      showToast(
        `Generated ${billsToSave.length} separate bills: ${billsToSave
          .map((b) => b.invoiceNumber)
          .join(', ')}`
      );
    } else {
      showToast(`Generated bill ${billsToSave[0].invoiceNumber}`);
    }
    setEditingBill(null);
    if (openPreviewAfter && billsToSave.length > 0) {
      setPreviewBill(billsToSave[0]);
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
    setTransactions((prev) => prev.filter((t) => t.billId !== bill.id));
    showToast(`Deleted bill ${bill.invoiceNumber}`);
  };

  const openPaymentForBill = (bill: Bill | null) => {
    setPaymentBill(bill);
    setPaymentModalOpen(true);
  };

  const handleSaveTransaction = async (
    tx: PaymentTransaction,
    overrideBillPaid?: number,
    overrideBillStatus?: BillStatus
  ) => {
    const res = await recordPaymentTransaction(
      tx,
      overrideBillPaid,
      overrideBillStatus
    );
    setTransactions((prev) => [res.transaction, ...prev]);
    setBills((prev) =>
      prev.map((b) =>
        b.id === res.billId
          ? {
              ...b,
              amountPaid: res.amountPaid,
              status: res.status,
              updatedAt: res.updatedAt,
            }
          : b
      )
    );
    showToast(`Saved payment for ${tx.invoiceNumber}`);
  };

  const handleUpdateBillStatusOnly = async (
    bill: Bill,
    newAmountPaid: number,
    newStatus: BillStatus
  ) => {
    await updateBillPayment(bill.id, newAmountPaid, newStatus);
    setBills((prev) =>
      prev.map((b) =>
        b.id === bill.id
          ? {
              ...b,
              amountPaid: newAmountPaid,
              status: newStatus,
              updatedAt: new Date().toISOString(),
            }
          : b
      )
    );
    showToast(`Updated status for ${bill.invoiceNumber}`);
  };

  const handleDeleteTransaction = async (tx: PaymentTransaction) => {
    if (
      !window.confirm(
        `Delete payment of ${settings.currencySymbol}${tx.amount} for ${tx.invoiceNumber}? This will update the bill's balance due.`
      )
    ) {
      return;
    }
    const res = await removeTransaction(tx.id);
    setTransactions((prev) => prev.filter((t) => t.id !== tx.id));
    if (res.billUpdated) {
      const { billId, amountPaid, status } = res.billUpdated;
      setBills((prev) =>
        prev.map((b) =>
          b.id === billId ? { ...b, amountPaid, status } : b
        )
      );
    }
    showToast(`Deleted transaction for ${tx.invoiceNumber}`);
  };

  const handleSaveGroup = async (group: OfficeGroup) => {
    await saveGroup(group);
    setGroups((prev) => {
      const exists = prev.some((g) => g.id === group.id);
      return exists
        ? prev.map((g) => (g.id === group.id ? group : g))
        : [...prev, group];
    });
    showToast(`Saved group ${group.name}`);
  };

  const handleSaveOffice = async (office: CorporateOffice) => {
    await saveOffice(office);
    setOffices((prev) => {
      const exists = prev.some((o) => o.id === office.id);
      const next = exists
        ? prev.map((o) => (o.id === office.id ? office : o))
        : [...prev, office];
      return next.sort((a, b) =>
        `${a.groupName || ''} ${a.name}`.localeCompare(
          `${b.groupName || ''} ${b.name}`
        )
      );
    });
    if (activeTab === 'builder' && !editingBill) {
      setBuilderOfficeId(office.id);
    }
    showToast(`Saved branch ${office.name} (${office.prefix})`);
  };

  const handleDeleteOffice = async (office: CorporateOffice) => {
    const hasBills = bills.some((b) => b.officeId === office.id);
    const msg = hasBills
      ? `${office.name} has existing bills. Existing bills will keep their invoice history, but the branch will be removed from the directory. Continue?`
      : `Delete branch "${office.name}"?`;
    if (!window.confirm(msg)) return;
    await removeOffice(office.id);
    setOffices((prev) => prev.filter((o) => o.id !== office.id));
    showToast(`Removed branch ${office.name}`);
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
    showToast('Updated default meal price in MySQL');
  };

  const handleSaveMealOptions = async (options: MealOption[]) => {
    await saveMealOptions(options);
    setMealOptions(options);
    showToast('Menu pricing saved to MySQL');
  };

  const handleSaveSettings = async (nextSettings: BusinessSettings) => {
    await saveSettings(nextSettings);
    setSettings(nextSettings);
    showToast('Business settings saved to MySQL');
  };

  const handleResetDemo = async () => {
    if (
      !window.confirm(
        'Reset MySQL database to default Kotak LFS Group, Kotak Tied Group, 19 branches, and sample bills?'
      )
    ) {
      return;
    }
    const snap = await resetDemoDatabase();
    setGroups(snap.groups);
    setOffices(snap.offices);
    setMealOptions(snap.mealOptions);
    setBills(snap.bills);
    setTransactions(snap.transactions || []);
    setSettings(snap.settings);
    setEditingBill(null);
    showToast('MySQL demo data restored');
  };

  const headerMeta: Record<NavTab, { title: string; subtitle: string }> = {
    dashboard: {
      title: 'Dashboard & Pending Dues',
      subtitle:
        'Track Kotak LFS & Tied branch deliveries, pending dues, and weekly invoices',
    },
    builder: {
      title: editingBill
        ? `Edit Bill — ${editingBill.invoiceNumber}`
        : 'New Corporate Lunch Bill',
      subtitle:
        'Select group & branch, log weekly multi-date lunch counts, and generate invoice',
    },
    bills: {
      title: 'All Bills & Dues Ledger',
      subtitle:
        'Search, edit, print invoices, copy dues reminders, and record branch payments',
    },
    transactions: {
      title: 'Transactions & Part Payments',
      subtitle:
        'Track every full payment, part payment, UPI/bank reference, and export Excel logs',
    },
    offices: {
      title: 'Corporate Groups & Branches',
      subtitle:
        'Manage Kotak LFS Group (₹85), Kotak Tied Group (₹100), and branch delivery details',
    },
    settings: {
      title: 'Menu Pricing & Cafe 1B Settings',
      subtitle:
        'Configure meal pricing, payment info, Proprietor stamp & MySQL database backup',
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
        Connecting to Cafe 1B POS (Flask + MySQL)...
      </div>
    );
  }

  if (apiError) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        }}
      >
        <div className="card" style={{ maxWidth: 560, width: '100%' }}>
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <AlertTriangle size={20} color="var(--rose)" />
              <h2>Backend Connection Required (Flask + MySQL)</h2>
            </div>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                background: 'var(--rose-soft)',
                border: '1px solid var(--rose-border)',
                color: 'var(--rose)',
                padding: '10px 12px',
                borderRadius: 0,
                fontSize: 13,
              }}
            >
              {apiError}
            </div>
            <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              Make sure MySQL is running and the Flask API server is started:
              <pre
                className="mono"
                style={{
                  background: '#0f172a',
                  color: '#f8fafc',
                  padding: '10px 12px',
                  borderRadius: 0,
                  marginTop: 8,
                  fontSize: 12.5,
                  overflowX: 'auto',
                }}
              >
                python backend/app.py
              </pre>
            </div>
            <div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={loadFromBackend}
              >
                <RefreshCw size={15} />
                Retry Connection
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      {/* Sidebar */}
      <aside className="sidebar no-print">
        <div>
          <div className="brand-box">
            <CafeLogo size={38} />
            <div>
              <div className="brand-title">{settings.businessName}</div>
              <div className="brand-sub">Lunch Courier Billing</div>
            </div>
          </div>

          <nav className="nav-list">
            <button
              type="button"
              className={`nav-btn ${activeTab === 'dashboard' ? 'active' : ''}`}
              onClick={() => setActiveTab('dashboard')}
            >
              <LayoutDashboard size={18} />
              Dashboard &amp; Dues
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
              Bills &amp; Invoices
              {unpaidBillsCount > 0 && (
                <span className="nav-badge">{unpaidBillsCount} due</span>
              )}
            </button>

            <button
              type="button"
              className={`nav-btn ${
                activeTab === 'transactions' ? 'active' : ''
              }`}
              onClick={() => setActiveTab('transactions')}
            >
              <ArrowLeftRight size={18} />
              Transactions
            </button>

            <button
              type="button"
              className={`nav-btn ${activeTab === 'offices' ? 'active' : ''}`}
              onClick={() => setActiveTab('offices')}
            >
              <Building2 size={18} />
              Groups &amp; Branches
            </button>

            <button
              type="button"
              className={`nav-btn ${activeTab === 'settings' ? 'active' : ''}`}
              onClick={() => setActiveTab('settings')}
            >
              <Settings size={18} />
              Menu &amp; Settings
            </button>
          </nav>
        </div>

        <div className="sidebar-footer">
          <strong>Flask + MySQL Connected</strong>
          Invoice format: <span className="mono">OFC-MM-YY-NN</span>
          <div style={{ marginTop: 4, fontSize: 11 }}>
            e.g. <span className="mono">BAN-12-26-01</span>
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
                + Branch
              </button>
            )}
            {activeTab !== 'builder' && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleOpenNewBill()}
              >
                <FilePlus2 size={16} />
                New Lunch Bill
              </button>
            )}
          </div>
        </header>

        <main className="page-content">
          {activeTab === 'dashboard' && (
            <DashboardView
              groups={groups}
              bills={bills}
              offices={offices}
              settings={settings}
              currencySymbol={settings.currencySymbol}
              onNewBill={handleOpenNewBill}
              onEditBill={handleEditBill}
              onPreviewBill={setPreviewBill}
              onRecordPayment={openPaymentForBill}
              onNavigateTab={(tab) => setActiveTab(tab)}
              onOpenBranchDueBill={handleOpenCombinedDueForBranch}
            />
          )}

          {activeTab === 'builder' && (
            <BillBuilderView
              groups={groups}
              offices={offices}
              mealOptions={mealOptions}
              existingBills={bills}
              editingBill={editingBill}
              preselectedOfficeId={builderOfficeId}
              defaultPaymentTermsDays={settings.defaultPaymentTermsDays}
              currencySymbol={settings.currencySymbol}
              onSaveBills={handleSaveBills}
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
              onRecordPayment={openPaymentForBill}
              onDeleteBill={handleDeleteBill}
              onOpenCombinedDue={(selected) => setCombinedDueBills(selected)}
            />
          )}

          {activeTab === 'transactions' && (
            <TransactionsView
              transactions={transactions}
              bills={bills}
              offices={offices}
              currencySymbol={settings.currencySymbol}
              onRecordPayment={() => openPaymentForBill(null)}
              onPreviewBillById={(billId) => {
                const found = bills.find((b) => b.id === billId);
                if (found) setPreviewBill(found);
              }}
              onDeleteTransaction={handleDeleteTransaction}
            />
          )}

          {activeTab === 'offices' && (
            <OfficesView
              groups={groups}
              offices={offices}
              bills={bills}
              currencySymbol={settings.currencySymbol}
              onAddGroup={() => {
                setEditingGroup(null);
                setGroupModalOpen(true);
              }}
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
              onOpenBranchDueBill={handleOpenCombinedDueForBranch}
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
        groups={groups}
        currencySymbol={settings.currencySymbol}
        onClose={() => setOfficeModalOpen(false)}
        onSave={handleSaveOffice}
      />

      <GroupModal
        isOpen={groupModalOpen}
        group={editingGroup}
        currencySymbol={settings.currencySymbol}
        onClose={() => setGroupModalOpen(false)}
        onSave={handleSaveGroup}
      />

      <InvoiceModal
        bill={previewBill}
        office={offices.find((o) => o.id === previewBill?.officeId)}
        transactions={transactions.filter(
          (t) => t.billId === previewBill?.id
        )}
        settings={settings}
        onClose={() => setPreviewBill(null)}
        onEdit={handleEditBill}
        onRecordPayment={openPaymentForBill}
      />

      <CombinedDueModal
        isOpen={Boolean(combinedDueBills && combinedDueBills.length > 0)}
        bills={combinedDueBills || []}
        offices={offices}
        settings={settings}
        onClose={() => setCombinedDueBills(null)}
      />

      <PaymentModal
        isOpen={paymentModalOpen}
        bill={paymentBill}
        bills={bills}
        transactions={transactions}
        currencySymbol={settings.currencySymbol}
        onClose={() => setPaymentModalOpen(false)}
        onSaveTransaction={handleSaveTransaction}
        onUpdateStatusOnly={handleUpdateBillStatusOnly}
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
