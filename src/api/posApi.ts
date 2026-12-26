import {
  Bill,
  BillStatus,
  BusinessSettings,
  CorporateOffice,
  MealOption,
  OfficeGroup,
  PaymentTransaction,
} from '../types/pos';

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ||
  '';

export interface PosDatabaseSnapshot {
  groups: OfficeGroup[];
  offices: CorporateOffice[];
  mealOptions: MealOption[];
  bills: Bill[];
  transactions: PaymentTransaction[];
  settings: BusinessSettings;
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  });
  if (!res.ok) {
    let message = `API request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      const text = await res.text().catch(() => '');
      if (text) message = text;
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export async function initializePosDb(): Promise<PosDatabaseSnapshot> {
  return apiRequest<PosDatabaseSnapshot>('/api/bootstrap');
}

export async function saveGroup(group: OfficeGroup): Promise<void> {
  await apiRequest(`/api/groups/${encodeURIComponent(group.id)}`, {
    method: 'PUT',
    body: JSON.stringify(group),
  });
}

export async function removeGroup(groupId: string): Promise<void> {
  await apiRequest(`/api/groups/${encodeURIComponent(groupId)}`, {
    method: 'DELETE',
  });
}

export async function saveOffice(office: CorporateOffice): Promise<void> {
  await apiRequest(`/api/offices/${encodeURIComponent(office.id)}`, {
    method: 'PUT',
    body: JSON.stringify(office),
  });
}

export async function removeOffice(officeId: string): Promise<void> {
  await apiRequest(`/api/offices/${encodeURIComponent(officeId)}`, {
    method: 'DELETE',
  });
}

export async function saveMealOptions(options: MealOption[]): Promise<void> {
  await apiRequest('/api/meal-options', {
    method: 'PUT',
    body: JSON.stringify(options),
  });
}

export async function saveBill(bill: Bill): Promise<void> {
  await apiRequest(`/api/bills/${encodeURIComponent(bill.id)}`, {
    method: 'PUT',
    body: JSON.stringify(bill),
  });
}

export async function updateBillPayment(
  billId: string,
  amountPaid: number,
  status: BillStatus
): Promise<void> {
  await apiRequest(`/api/bills/${encodeURIComponent(billId)}/payment`, {
    method: 'PATCH',
    body: JSON.stringify({ amountPaid, status }),
  });
}

export async function removeBill(billId: string): Promise<void> {
  await apiRequest(`/api/bills/${encodeURIComponent(billId)}`, {
    method: 'DELETE',
  });
}

export interface RecordTransactionResponse {
  transaction: PaymentTransaction;
  billId: string;
  amountPaid: number;
  status: BillStatus;
  updatedAt: string;
}

export async function recordPaymentTransaction(
  tx: PaymentTransaction,
  overrideBillPaid?: number,
  overrideBillStatus?: BillStatus
): Promise<RecordTransactionResponse> {
  return apiRequest<RecordTransactionResponse>('/api/transactions', {
    method: 'POST',
    body: JSON.stringify({
      ...tx,
      ...(overrideBillPaid !== undefined ? { overrideBillPaid } : {}),
      ...(overrideBillStatus !== undefined ? { overrideBillStatus } : {}),
    }),
  });
}

export async function removeTransaction(txId: string): Promise<{
  deleted: string;
  billUpdated: {
    billId: string;
    amountPaid: number;
    status: BillStatus;
  } | null;
}> {
  return apiRequest(`/api/transactions/${encodeURIComponent(txId)}`, {
    method: 'DELETE',
  });
}

export async function saveSettings(settings: BusinessSettings): Promise<void> {
  await apiRequest('/api/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
}

export async function resetDemoDatabase(): Promise<PosDatabaseSnapshot> {
  return apiRequest<PosDatabaseSnapshot>('/api/demo/reset', {
    method: 'POST',
  });
}

export async function exportDatabaseBackup(): Promise<PosDatabaseSnapshot> {
  return initializePosDb();
}
