import type {
  AuditLogEntry,
  DatasetRecord,
  InventoryItem,
  ProductCategory,
  SaleTransaction,
} from '../types/inventory';
import { PRODUCT_CATEGORIES } from '../types/inventory';
import { normalizeGtin } from './barcode';

export interface PersistedShopState {
  inventory: InventoryItem[];
  auditLogs: AuditLogEntry[];
  salesHistory: SaleTransaction[];
  soundEnabled: boolean;
}

const DB_NAME = 'medpos_local_db';
const DB_VERSION = 1;
const STORE_NAME = 'shop_state';
const STATE_KEY = 'primary';
const LS_FALLBACK_KEY = 'medpos_shop_state_v1';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
  });
}

export async function loadPersistedState(): Promise<PersistedShopState | null> {
  try {
    const db = await openDb();
    const result = await new Promise<PersistedShopState | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => resolve((req.result as PersistedShopState | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (result) return result;
  } catch {
    // Fallback to localStorage
  }

  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (raw) {
      return JSON.parse(raw) as PersistedShopState;
    }
  } catch {
    // Ignore parse error
  }
  return null;
}

export async function savePersistedState(state: PersistedShopState): Promise<void> {
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(state));
  } catch {
    // Ignore localStorage quota errors if IndexedDB succeeds
  }

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(state, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    // localStorage fallback already attempted
  }
}

export function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportInventoryToCsv(inventory: InventoryItem[]): string {
  const headers = [
    'id',
    'source_row',
    'code',
    'type',
    'gs1_prefix',
    'product_name',
    'status',
    'category',
    'genericSalt',
    'batchNumber',
    'expiryDate',
    'mrp',
    'costPrice',
    'discountPercent',
    'stock',
    'minStockThreshold',
  ];
  const rows = inventory.map((item) =>
    headers.map((h) => escapeCsvCell(item[h as keyof InventoryItem])).join(',')
  );
  return [headers.join(','), ...rows].join('\r\n');
}

export function exportAuditLogsToCsv(logs: AuditLogEntry[]): string {
  const headers = [
    'id',
    'timestamp',
    'action',
    'code',
    'productName',
    'deltaQty',
    'previousStock',
    'newStock',
    'batchNumber',
    'expiryDate',
    'mrp',
    'costPrice',
    'note',
  ];
  const rows = logs.map((entry) =>
    headers.map((h) => escapeCsvCell(entry[h as keyof AuditLogEntry])).join(',')
  );
  return [headers.join(','), ...rows].join('\r\n');
}

export function exportBillingToCsv(sales: SaleTransaction[]): string {
  const headers = [
    'billNumber',
    'dateTime',
    'customerName',
    'paymentMethod',
    'itemName',
    'barcode',
    'batchNumber',
    'expiryDate',
    'quantity',
    'mrp',
    'discountPercent',
    'netUnitPrice',
    'lineTotal',
    'billSubtotalMrp',
    'billTotalDiscount',
    'billGrandTotal',
  ];
  const rows: string[] = [];
  for (const tx of sales) {
    const dt = new Date(tx.timestamp).toLocaleString('en-IN');
    for (const item of tx.items) {
      rows.push(
        [
          tx.billNumber,
          dt,
          tx.customerName,
          tx.paymentMethod,
          item.productName,
          item.code,
          item.batchNumber,
          item.expiryDate || '-',
          item.quantity,
          item.mrp.toFixed(2),
          item.discountPercent,
          item.netUnitPrice.toFixed(2),
          (item.netUnitPrice * item.quantity).toFixed(2),
          tx.subtotalMrp.toFixed(2),
          tx.totalDiscount.toFixed(2),
          tx.grandTotal.toFixed(2),
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
  }
  return [headers.join(','), ...rows].join('\r\n');
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

export interface ParsedImportPayload {
  kind: 'full_backup' | 'dataset' | 'csv_inventory';
  inventory?: InventoryItem[];
  dataset?: DatasetRecord[];
  auditLogs?: AuditLogEntry[];
  salesHistory?: SaleTransaction[];
}

export function parseImportedFile(filename: string, text: string): ParsedImportPayload {
  const lower = filename.toLowerCase();

  if (lower.endsWith('.csv') || (!text.trim().startsWith('{') && !text.trim().startsWith('['))) {
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      throw new Error('CSV file must include a header row and at least one data row.');
    }
    const headers = parseCsvLine(lines[0]).map((h) => h.trim());
    const codeIdx = headers.indexOf('code');
    if (codeIdx === -1) {
      throw new Error('CSV must include a "code" column.');
    }

    const nowIso = new Date().toISOString();
    const items: InventoryItem[] = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      const get = (name: string) => {
        const idx = headers.indexOf(name);
        return idx >= 0 ? (cols[idx] ?? '').trim() : '';
      };

      const code = get('code');
      if (!code) continue;
      const productName = get('product_name') || null;
      const statusRaw = get('status');
      const status = statusRaw === 'matched' || productName ? 'matched' : 'unmatched';
      const rawCat = get('category');
      const category = (PRODUCT_CATEGORIES as readonly string[]).includes(rawCat)
        ? (rawCat as ProductCategory)
        : '';

      items.push({
        id: Number(get('id')) || i,
        source_row: get('source_row') ? Number(get('source_row')) : null,
        code,
        type: get('type') || 'EAN-13',
        gs1_prefix: get('gs1_prefix') || null,
        product_name: productName,
        status,
        normalizedCode: normalizeGtin(code),
        category,
        genericSalt: get('genericSalt'),
        batchNumber: get('batchNumber'),
        expiryDate: get('expiryDate'),
        mrp: Number(get('mrp')) || 0,
        costPrice: Number(get('costPrice')) || 0,
        discountPercent: Number(get('discountPercent')) || 0,
        stock: Number(get('stock')) || 0,
        minStockThreshold: Number(get('minStockThreshold')) || 8,
        updatedAt: nowIso,
      });
    }

    return { kind: 'csv_inventory', inventory: items };
  }

  const parsed = JSON.parse(text) as unknown;

  // Case 1: Array matching web_app_dataset.json
  if (Array.isArray(parsed)) {
    const records: DatasetRecord[] = parsed
      .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object' && 'code' in r))
      .map((r, idx) => {
        const productName =
          typeof r.product_name === 'string' && r.product_name.trim() ? r.product_name.trim() : null;
        return {
          id: typeof r.id === 'number' ? r.id : idx + 1,
          source_row: typeof r.source_row === 'number' ? r.source_row : null,
          code: String(r.code).trim(),
          type: typeof r.type === 'string' ? r.type : 'EAN-13',
          gs1_prefix: typeof r.gs1_prefix === 'string' ? r.gs1_prefix : null,
          product_name: productName,
          status: r.status === 'matched' || productName ? 'matched' : 'unmatched',
        };
      });

    if (records.length === 0) {
      throw new Error('JSON array did not contain any valid dataset records.');
    }
    return { kind: 'dataset', dataset: records };
  }

  // Case 2: Full backup object
  if (parsed && typeof parsed === 'object' && 'inventory' in parsed && Array.isArray((parsed as { inventory: unknown }).inventory)) {
    const obj = parsed as Partial<PersistedShopState>;
    return {
      kind: 'full_backup',
      inventory: obj.inventory ?? [],
      auditLogs: obj.auditLogs ?? [],
      salesHistory: obj.salesHistory ?? [],
    };
  }

  throw new Error('Unrecognized JSON structure. Expected web_app_dataset.json array or backup JSON.');
}
