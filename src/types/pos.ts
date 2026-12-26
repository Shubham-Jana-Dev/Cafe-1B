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

export interface OfficeGroup {
  id: string;
  name: string; // e.g., "Kotak LFS Group", "Kotak Tied Group"
  companyName: string; // e.g., "KOTAK MAHINDRA LIFE INSURANCE CO. LTD"
  prefix: string;
  defaultFoodPrice: number;
  description: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CorporateOffice {
  id: string;
  groupId?: string;
  groupName?: string; // e.g., "Kotak LFS Group"
  companyName?: string; // e.g., "KOTAK MAHINDRA LIFE INSURANCE CO. LTD"
  name: string; // Branch Name, e.g., "BANSDRONI"
  prefix: string; // 3-letter uppercase code, e.g., "KOT"
  foodPrice: number; // Branch-specific food price (e.g., 85 or 100)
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

export type PaymentMode =
  | 'UPI'
  | 'Bank Transfer'
  | 'Cash'
  | 'Cheque'
  | 'Card'
  | 'Adjustment';

export type PaymentType = 'part' | 'full' | 'advance' | 'adjustment';

export interface PaymentTransaction {
  id: string;
  billId: string;
  officeId: string;
  invoiceNumber: string;
  groupName: string;
  officeName: string;
  amount: number;
  paymentDate: string; // YYYY-MM-DD
  paymentMode: PaymentMode;
  referenceNo: string;
  paymentType: PaymentType;
  notes: string;
  createdAt: string;
}

export interface Bill {
  id: string;
  officeId: string;
  groupNameSnapshot?: string;
  companyNameSnapshot?: string;
  officeNameSnapshot: string; // Branch Name
  officePrefix: string;
  billMonth: number; // 1-12
  billYear: number; // e.g., 2026
  sequenceCount: number; // 1, 2, 3...
  invoiceNumber: string; // e.g., KOT-12-26-01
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
  orderedByName?: string;
  orderedByMobile?: string;
  orderProofImageDataUrl?: string | null;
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
