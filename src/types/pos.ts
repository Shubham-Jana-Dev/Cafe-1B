export type MealCategory = 'meal' | 'snacks' | 'addon';

export interface MealOption {
  id: string;
  name: string;
  description: string;
  defaultPrice: number;
  category: MealCategory;
  isActive: boolean;
  sortOrder: number;
}

export interface CorporateOffice {
  id: string;
  name: string;
  prefix: string; // 3-letter uppercase code derived from name (editable)
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  pan?: string;
  gstin: string;
  defaultTiffinEstimate: number;
  notes: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BillLineItem {
  id: string;
  mealOptionId: string;
  label: string;
  quantity: number;
  unitPrice: number;
  deliveryDate?: string;
  notes?: string;
}

export type BillStatus = 'draft' | 'sent' | 'partial' | 'paid' | 'overdue';

export interface Bill {
  id: string;
  officeId: string;
  officeNameSnapshot: string;
  officePrefix: string;
  billMonth: number; // 1-12
  billYear: number; // e.g., 2026
  sequenceCount: number; // 1, 2, 3...
  invoiceNumber: string; // e.g., TCS-12-26-02
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  periodStart: string; // YYYY-MM-DD
  periodEnd: string; // YYYY-MM-DD
  items: BillLineItem[];
  deliveryCharge: number;
  discountAmount: number;
  taxPercent: number;
  manualTotalOverride: number | null;
  amountPaid: number;
  status: BillStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessSettings {
  id: 'main';
  businessName: string;
  tagline: string;
  phone: string;
  email: string;
  address: string;
  pan?: string;
  gstin: string;
  upiId: string;
  bankDetails: string;
  currencySymbol: string;
  defaultPaymentTermsDays: number;
  invoiceFooterNote: string;
  showStampOnBills?: boolean;
  customStampDataUrl?: string | null;
  showSignatureOnBills?: boolean;
  customSignatureDataUrl?: string | null;
}

export interface BillTotals {
  totalTiffinCount: number;
  subtotal: number;
  taxAmount: number;
  computedTotal: number;
  finalTotal: number;
  balanceDue: number;
  isOverridden: boolean;
}
