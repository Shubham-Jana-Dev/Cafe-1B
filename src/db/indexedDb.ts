import {
  Bill,
  BusinessSettings,
  CorporateOffice,
  MealOption,
} from '../types/pos';
import {
  DEFAULT_MEAL_OPTIONS,
  DEFAULT_SETTINGS,
  SEED_BILLS,
  SEED_OFFICES,
} from '../data/seedData';

const DB_NAME = 'cafe_1b_pos_db';
const DB_VERSION = 1;

const STORES = {
  OFFICES: 'offices',
  MEAL_OPTIONS: 'mealOptions',
  BILLS: 'bills',
  SETTINGS: 'settings',
} as const;

type StoreName = (typeof STORES)[keyof typeof STORES];

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORES.OFFICES)) {
        const officeStore = db.createObjectStore(STORES.OFFICES, {
          keyPath: 'id',
        });
        officeStore.createIndex('prefix', 'prefix', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.MEAL_OPTIONS)) {
        db.createObjectStore(STORES.MEAL_OPTIONS, { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains(STORES.BILLS)) {
        const billStore = db.createObjectStore(STORES.BILLS, { keyPath: 'id' });
        billStore.createIndex('officeId', 'officeId', { unique: false });
        billStore.createIndex('invoiceNumber', 'invoiceNumber', {
          unique: false,
        });
        billStore.createIndex('status', 'status', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
        db.createObjectStore(STORES.SETTINGS, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error || new Error('Failed to open IndexedDB'));
  });
}

function getAllFromStore<T>(db: IDBDatabase, storeName: StoreName): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error);
  });
}

function putInStore<T>(
  db: IDBDatabase,
  storeName: StoreName,
  value: T
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function putManyInStore<T>(
  db: IDBDatabase,
  storeName: StoreName,
  values: T[]
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    values.forEach((v) => store.put(v));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function deleteFromStore(
  db: IDBDatabase,
  storeName: StoreName,
  id: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function clearStore(db: IDBDatabase, storeName: StoreName): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export interface PosDatabaseSnapshot {
  offices: CorporateOffice[];
  mealOptions: MealOption[];
  bills: Bill[];
  settings: BusinessSettings;
}

/**
 * Initializes IndexedDB and seeds demo data on first visit (when empty).
 */
export async function initializePosDb(): Promise<PosDatabaseSnapshot> {
  const db = await openDatabase();
  try {
    let [offices, mealOptions, bills, settingsList] = await Promise.all([
      getAllFromStore<CorporateOffice>(db, STORES.OFFICES),
      getAllFromStore<MealOption>(db, STORES.MEAL_OPTIONS),
      getAllFromStore<Bill>(db, STORES.BILLS),
      getAllFromStore<BusinessSettings>(db, STORES.SETTINGS),
    ]);

    if (mealOptions.length === 0) {
      await putManyInStore(db, STORES.MEAL_OPTIONS, DEFAULT_MEAL_OPTIONS);
      mealOptions = [...DEFAULT_MEAL_OPTIONS];
    }

    if (settingsList.length === 0) {
      await putInStore(db, STORES.SETTINGS, DEFAULT_SETTINGS);
      settingsList = [DEFAULT_SETTINGS];
    } else {
      // Upgrade initial placeholder settings to real CAFÉ 1B details if unchanged
      const current = settingsList[0];
      if (
        current.phone === '+91 98765 43210' ||
        current.gstin === '19AABCC1234D1Z5'
      ) {
        const upgraded: BusinessSettings = {
          ...current,
          businessName:
            current.businessName === 'Cafe 1B POS'
              ? DEFAULT_SETTINGS.businessName
              : current.businessName,
          phone:
            current.phone === '+91 98765 43210'
              ? DEFAULT_SETTINGS.phone
              : current.phone,
          address:
            current.address === 'Plot 1B, Sector V, Salt Lake, Kolkata 700091'
              ? DEFAULT_SETTINGS.address
              : current.address,
          pan: current.pan || DEFAULT_SETTINGS.pan,
          gstin:
            current.gstin === '19AABCC1234D1Z5'
              ? DEFAULT_SETTINGS.gstin
              : current.gstin,
        };
        await putInStore(db, STORES.SETTINGS, upgraded);
        settingsList = [upgraded];
      }
    }

    // Seed offices and sample bills only if both offices & bills are completely empty
    if (offices.length === 0 && bills.length === 0) {
      await Promise.all([
        putManyInStore(db, STORES.OFFICES, SEED_OFFICES),
        putManyInStore(db, STORES.BILLS, SEED_BILLS),
      ]);
      offices = [...SEED_OFFICES];
      bills = [...SEED_BILLS];
      localStorage.setItem('cafe1b_multidate_seed_v1', '1');
    } else if (!localStorage.getItem('cafe1b_multidate_seed_v1')) {
      // One-time addition of multi-date weekly sample bills into existing demo DB
      const existingOfficeIds = new Set(offices.map((o) => o.id));
      const existingBillIds = new Set(bills.map((b) => b.id));

      const officesToAdd = SEED_OFFICES.filter(
        (o) => o.id === 'office-kotak' && !existingOfficeIds.has(o.id)
      );
      const billsToAdd = SEED_BILLS.filter(
        (b) =>
          (b.id === 'bill-kot-1' || b.id === 'bill-tcs-weekly') &&
          !existingBillIds.has(b.id)
      );

      if (officesToAdd.length > 0) {
        await putManyInStore(db, STORES.OFFICES, officesToAdd);
        offices = [...offices, ...officesToAdd];
      }
      if (billsToAdd.length > 0) {
        await putManyInStore(db, STORES.BILLS, billsToAdd);
        bills = [...bills, ...billsToAdd];
      }
      localStorage.setItem('cafe1b_multidate_seed_v1', '1');
    }

    mealOptions.sort((a, b) => a.sortOrder - b.sortOrder);
    bills.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return {
      offices,
      mealOptions,
      bills,
      settings: settingsList[0] || DEFAULT_SETTINGS,
    };
  } finally {
    db.close();
  }
}

export async function saveOffice(office: CorporateOffice): Promise<void> {
  const db = await openDatabase();
  try {
    await putInStore(db, STORES.OFFICES, office);
  } finally {
    db.close();
  }
}

export async function removeOffice(officeId: string): Promise<void> {
  const db = await openDatabase();
  try {
    await deleteFromStore(db, STORES.OFFICES, officeId);
  } finally {
    db.close();
  }
}

export async function saveMealOption(option: MealOption): Promise<void> {
  const db = await openDatabase();
  try {
    await putInStore(db, STORES.MEAL_OPTIONS, option);
  } finally {
    db.close();
  }
}

export async function saveMealOptions(options: MealOption[]): Promise<void> {
  const db = await openDatabase();
  try {
    await putManyInStore(db, STORES.MEAL_OPTIONS, options);
  } finally {
    db.close();
  }
}

export async function saveBill(bill: Bill): Promise<void> {
  const db = await openDatabase();
  try {
    await putInStore(db, STORES.BILLS, bill);
  } finally {
    db.close();
  }
}

export async function removeBill(billId: string): Promise<void> {
  const db = await openDatabase();
  try {
    await deleteFromStore(db, STORES.BILLS, billId);
  } finally {
    db.close();
  }
}

export async function saveSettings(settings: BusinessSettings): Promise<void> {
  const db = await openDatabase();
  try {
    await putInStore(db, STORES.SETTINGS, settings);
  } finally {
    db.close();
  }
}

export async function resetDemoDatabase(): Promise<PosDatabaseSnapshot> {
  const db = await openDatabase();
  try {
    await Promise.all([
      clearStore(db, STORES.OFFICES),
      clearStore(db, STORES.MEAL_OPTIONS),
      clearStore(db, STORES.BILLS),
      clearStore(db, STORES.SETTINGS),
    ]);
    await Promise.all([
      putManyInStore(db, STORES.OFFICES, SEED_OFFICES),
      putManyInStore(db, STORES.MEAL_OPTIONS, DEFAULT_MEAL_OPTIONS),
      putManyInStore(db, STORES.BILLS, SEED_BILLS),
      putInStore(db, STORES.SETTINGS, DEFAULT_SETTINGS),
    ]);
    return {
      offices: [...SEED_OFFICES],
      mealOptions: [...DEFAULT_MEAL_OPTIONS],
      bills: [...SEED_BILLS].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      ),
      settings: { ...DEFAULT_SETTINGS },
    };
  } finally {
    db.close();
  }
}

export async function exportDatabaseBackup(): Promise<PosDatabaseSnapshot> {
  return initializePosDb();
}
