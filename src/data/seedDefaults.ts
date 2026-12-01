import rawDataset from './web_app_dataset.json';
import type { AuditLogEntry, DatasetRecord, InventoryItem } from '../types/inventory';
import { normalizeGtin } from '../utils/barcode';

interface SeedPreset {
  mrp: number;
  costPrice: number;
  discountPercent: number;
  stock: number;
  batchNumber: string;
  expiryOffsetDays: number;
}

const MATCHED_PRESETS: Record<string, SeedPreset> = {
  'volini-55g': { mrp: 245, costPrice: 178, discountPercent: 5, stock: 24, batchNumber: 'VL2604A', expiryOffsetDays: 420 },
  'eno': { mrp: 65, costPrice: 46, discountPercent: 0, stock: 48, batchNumber: 'EN912B', expiryOffsetDays: 365 },
  'shelcal 500': { mrp: 158, costPrice: 112, discountPercent: 10, stock: 32, batchNumber: 'SC5021', expiryOffsetDays: 510 },
  'vicks': { mrp: 120, costPrice: 86, discountPercent: 5, stock: 18, batchNumber: 'VK3301', expiryOffsetDays: 290 },
  'movexx MR': { mrp: 185, costPrice: 129, discountPercent: 10, stock: 15, batchNumber: 'MX882C', expiryOffsetDays: 38 }, // Expiring soon (<60d)
  'ketostar soap': { mrp: 115, costPrice: 74, discountPercent: 5, stock: 6, batchNumber: 'KS104D', expiryOffsetDays: 210 }, // Low stock
  'calamine lotion': { mrp: 135, costPrice: 92, discountPercent: 5, stock: 14, batchNumber: 'CL771A', expiryOffsetDays: 310 },
  'fucidine oint': { mrp: 162, costPrice: 118, discountPercent: 8, stock: 11, batchNumber: 'FC409M', expiryOffsetDays: 45 }, // Expiring soon (<60d)
  'smyle mouth gel': { mrp: 85, costPrice: 55, discountPercent: 5, stock: 4, batchNumber: 'SM221G', expiryOffsetDays: 180 }, // Low stock
  'omnigel spray': { mrp: 260, costPrice: 188, discountPercent: 10, stock: 19, batchNumber: 'OG615P', expiryOffsetDays: 480 },
  'amrutanjan spray': { mrp: 175, costPrice: 124, discountPercent: 5, stock: 12, batchNumber: 'AM193S', expiryOffsetDays: 390 },
  'nise d spray': { mrp: 210, costPrice: 148, discountPercent: 10, stock: 9, batchNumber: 'ND554K', expiryOffsetDays: 25 }, // Expiring soon (<60d)
  'savlon hand wash': { mrp: 99, costPrice: 71, discountPercent: 0, stock: 28, batchNumber: 'SV802W', expiryOffsetDays: 540 },
  'vicks-cough drops': { mrp: 30, costPrice: 20, discountPercent: 0, stock: 60, batchNumber: 'VC119D', expiryOffsetDays: 400 },
  'chripala churna': { mrp: 140, costPrice: 95, discountPercent: 5, stock: 3, batchNumber: 'CC092H', expiryOffsetDays: -12 }, // Expired demo item
  'indhulekha': { mrp: 432, costPrice: 325, discountPercent: 5, stock: 8, batchNumber: 'IN774R', expiryOffsetDays: 330 },
  'odonil': { mrp: 78, costPrice: 56, discountPercent: 0, stock: 22, batchNumber: 'OD302F', expiryOffsetDays: 600 },
  'good knight': { mrp: 95, costPrice: 68, discountPercent: 0, stock: 5, batchNumber: 'GK901Q', expiryOffsetDays: 360 }, // Low stock
  'bioline': { mrp: 145, costPrice: 98, discountPercent: 5, stock: 16, batchNumber: 'BL440E', expiryOffsetDays: 270 },
  'vaseline deep moisture 400ml': { mrp: 395, costPrice: 289, discountPercent: 8, stock: 10, batchNumber: 'VD400L', expiryOffsetDays: 440 },
};

function offsetDateIso(offsetDays: number, baseDate = new Date()): string {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function buildInventoryFromDataset(
  records: DatasetRecord[],
  seedPresets = true
): InventoryItem[] {
  const nowIso = new Date().toISOString();

  return records.map((rec) => {
    const preset =
      seedPresets && rec.status === 'matched' && rec.product_name
        ? MATCHED_PRESETS[rec.product_name]
        : undefined;

    return {
      ...rec,
      normalizedCode: normalizeGtin(rec.code),
      batchNumber: preset?.batchNumber ?? '',
      expiryDate: preset ? offsetDateIso(preset.expiryOffsetDays) : '',
      mrp: preset?.mrp ?? 0,
      costPrice: preset?.costPrice ?? 0,
      discountPercent: preset?.discountPercent ?? 0,
      stock: preset?.stock ?? 0,
      minStockThreshold: 8,
      updatedAt: nowIso,
    };
  });
}

export function createInitialSeedState(): {
  inventory: InventoryItem[];
  auditLogs: AuditLogEntry[];
} {
  const dataset = rawDataset as DatasetRecord[];
  const inventory = buildInventoryFromDataset(dataset, true);
  const nowIso = new Date().toISOString();

  const auditLogs: AuditLogEntry[] = [
    {
      id: `audit-seed-${Date.now()}`,
      timestamp: nowIso,
      action: 'IMPORT',
      itemId: null,
      code: 'web_app_dataset.json',
      productName: `${dataset.length} Catalog SKUs Loaded`,
      deltaQty: inventory.reduce((sum, item) => sum + item.stock, 0),
      previousStock: 0,
      newStock: inventory.reduce((sum, item) => sum + item.stock, 0),
      note: `Pre-loaded ${dataset.filter((d) => d.status === 'matched').length} matched & ${dataset.filter((d) => d.status === 'unmatched').length} unmatched barcodes from web_app_dataset.json`,
    },
  ];

  return { inventory, auditLogs };
}
