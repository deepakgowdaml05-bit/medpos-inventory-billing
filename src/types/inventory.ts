export type DatasetStatus = 'matched' | 'unmatched';

export const PRODUCT_CATEGORIES = [
  'Tablet',
  'Capsule',
  'Syrup',
  'Liquid',
  'Powder',
  'Ointment / Cream',
  'Drops',
  'Injection',
  'OTC / Wellness',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export interface DatasetRecord {
  id: number;
  source_row: number | null;
  code: string;
  type: string;
  gs1_prefix: string | null;
  product_name: string | null;
  status: DatasetStatus;
}

export interface InventoryItem extends DatasetRecord {
  normalizedCode: string;
  category: ProductCategory | '';
  genericSalt: string;
  batchNumber: string;
  expiryDate: string; // YYYY-MM-DD or ''
  mrp: number;
  costPrice: number;
  discountPercent: number;
  stock: number;
  minStockThreshold: number;
  updatedAt: string;
}

export interface CartItem {
  itemId: number;
  code: string;
  productName: string;
  batchNumber: string;
  expiryDate: string;
  mrp: number;
  costPrice: number;
  discountPercent: number;
  netUnitPrice: number;
  quantity: number;
  availableStock: number;
}

export type AuditAction = 'INWARD' | 'SALE' | 'ADJUSTMENT' | 'REGISTERED' | 'IMPORT';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: AuditAction;
  itemId: number | null;
  code: string;
  productName: string;
  deltaQty: number;
  previousStock: number;
  newStock: number;
  batchNumber?: string;
  expiryDate?: string;
  mrp?: number;
  costPrice?: number;
  note: string;
}

export type PaymentMethod = 'Cash' | 'UPI' | 'Card';

export interface SaleTransaction {
  id: string;
  billNumber: string;
  timestamp: string;
  customerName: string;
  paymentMethod: PaymentMethod;
  items: CartItem[];
  subtotalMrp: number;
  totalDiscount: number;
  grandTotal: number;
  estimatedProfit: number;
  itemCount: number;
}

export interface ParsedBarcode {
  raw: string;
  normalizedGtin: string;
  codeType: string;
  gs1Prefix: string | null;
  batchNumber: string;
  expiryDate: string; // YYYY-MM-DD or ''
  serialNumber: string;
  suggestedName: string;
}

export type ExpiryState = 'expired' | 'expiring_soon' | 'valid' | 'unknown';

export type AppTab = 'pos' | 'inventory' | 'dashboard';
