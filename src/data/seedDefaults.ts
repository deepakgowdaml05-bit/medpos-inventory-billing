import rawDataset from './web_app_dataset.json';
import type {
  AuditLogEntry,
  DatasetRecord,
  InventoryItem,
  ProductCategory,
} from '../types/inventory';
import { normalizeGtin } from '../utils/barcode';

interface SeedPreset {
  category: ProductCategory;
  genericSalt: string;
  mrp: number;
  costPrice: number;
  discountPercent: number;
  stock: number;
  batchNumber: string;
  expiryOffsetDays: number;
}

const MATCHED_PRESETS: Record<string, SeedPreset> = {
  'volini-55g': {
    category: 'Ointment / Cream',
    genericSalt: 'Diclofenac Diethylamine',
    mrp: 245,
    costPrice: 178,
    discountPercent: 5,
    stock: 24,
    batchNumber: 'VL2604A',
    expiryOffsetDays: 420,
  },
  eno: {
    category: 'Powder',
    genericSalt: 'Svarjiksara + Nimbukamlam',
    mrp: 65,
    costPrice: 46,
    discountPercent: 0,
    stock: 48,
    batchNumber: 'EN912B',
    expiryOffsetDays: 365,
  },
  'shelcal 500': {
    category: 'Tablet',
    genericSalt: 'Calcium Carbonate + Vitamin D3',
    mrp: 158,
    costPrice: 112,
    discountPercent: 10,
    stock: 32,
    batchNumber: 'SC5021',
    expiryOffsetDays: 510,
  },
  vicks: {
    category: 'Ointment / Cream',
    genericSalt: 'Camphor + Menthol + Eucalyptus',
    mrp: 120,
    costPrice: 86,
    discountPercent: 5,
    stock: 18,
    batchNumber: 'VK3301',
    expiryOffsetDays: 290,
  },
  'movexx MR': {
    category: 'Tablet',
    genericSalt: 'Aceclofenac + Paracetamol + Chlorzoxazone',
    mrp: 185,
    costPrice: 129,
    discountPercent: 10,
    stock: 15,
    batchNumber: 'MX882C',
    expiryOffsetDays: 38,
  },
  'ketostar soap': {
    category: 'OTC / Wellness',
    genericSalt: 'Ketoconazole 2%',
    mrp: 115,
    costPrice: 74,
    discountPercent: 5,
    stock: 6,
    batchNumber: 'KS104D',
    expiryOffsetDays: 210,
  },
  'calamine lotion': {
    category: 'Liquid',
    genericSalt: 'Calamine + Zinc Oxide',
    mrp: 135,
    costPrice: 92,
    discountPercent: 5,
    stock: 14,
    batchNumber: 'CL771A',
    expiryOffsetDays: 310,
  },
  'fucidine oint': {
    category: 'Ointment / Cream',
    genericSalt: 'Fusidic Acid 2%',
    mrp: 162,
    costPrice: 118,
    discountPercent: 8,
    stock: 11,
    batchNumber: 'FC409M',
    expiryOffsetDays: 45,
  },
  'smyle mouth gel': {
    category: 'Ointment / Cream',
    genericSalt: 'Choline Salicylate',
    mrp: 85,
    costPrice: 55,
    discountPercent: 5,
    stock: 4,
    batchNumber: 'SM221G',
    expiryOffsetDays: 180,
  },
  'omnigel spray': {
    category: 'Liquid',
    genericSalt: 'Diclofenac + Linseed Oil',
    mrp: 260,
    costPrice: 188,
    discountPercent: 10,
    stock: 19,
    batchNumber: 'OG615P',
    expiryOffsetDays: 480,
  },
  'amrutanjan spray': {
    category: 'Liquid',
    genericSalt: 'Methyl Salicylate + Menthol',
    mrp: 175,
    costPrice: 124,
    discountPercent: 5,
    stock: 12,
    batchNumber: 'AM193S',
    expiryOffsetDays: 390,
  },
  'nise d spray': {
    category: 'Liquid',
    genericSalt: 'Nimesulide + Methyl Salicylate',
    mrp: 210,
    costPrice: 148,
    discountPercent: 10,
    stock: 9,
    batchNumber: 'ND554K',
    expiryOffsetDays: 25,
  },
  'savlon hand wash': {
    category: 'Liquid',
    genericSalt: 'Chlorhexidine Gluconate',
    mrp: 99,
    costPrice: 71,
    discountPercent: 0,
    stock: 28,
    batchNumber: 'SV802W',
    expiryOffsetDays: 540,
  },
  'vicks-cough drops': {
    category: 'OTC / Wellness',
    genericSalt: 'Menthol + Ginger Herbal Lozenges',
    mrp: 30,
    costPrice: 20,
    discountPercent: 0,
    stock: 60,
    batchNumber: 'VC119D',
    expiryOffsetDays: 400,
  },
  'chripala churna': {
    category: 'Powder',
    genericSalt: 'Triphala Herbal Powder',
    mrp: 140,
    costPrice: 95,
    discountPercent: 5,
    stock: 3,
    batchNumber: 'CC092H',
    expiryOffsetDays: -12,
  },
  indhulekha: {
    category: 'Liquid',
    genericSalt: 'Bhringraj Ayurvedic Hair Oil',
    mrp: 432,
    costPrice: 325,
    discountPercent: 5,
    stock: 8,
    batchNumber: 'IN774R',
    expiryOffsetDays: 330,
  },
  odonil: {
    category: 'OTC / Wellness',
    genericSalt: 'Air Freshener Block',
    mrp: 78,
    costPrice: 56,
    discountPercent: 0,
    stock: 22,
    batchNumber: 'OD302F',
    expiryOffsetDays: 600,
  },
  'good knight': {
    category: 'Liquid',
    genericSalt: 'Transfluthrin Liquid Refill',
    mrp: 95,
    costPrice: 68,
    discountPercent: 0,
    stock: 5,
    batchNumber: 'GK901Q',
    expiryOffsetDays: 360,
  },
  bioline: {
    category: 'OTC / Wellness',
    genericSalt: 'Personal Care',
    mrp: 145,
    costPrice: 98,
    discountPercent: 5,
    stock: 16,
    batchNumber: 'BL440E',
    expiryOffsetDays: 270,
  },
  'vaseline deep moisture 400ml': {
    category: 'Liquid',
    genericSalt: 'Glycerin + Petrolatum Lotion',
    mrp: 395,
    costPrice: 289,
    discountPercent: 8,
    stock: 10,
    batchNumber: 'VD400L',
    expiryOffsetDays: 440,
  },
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
      category: preset?.category ?? '',
      genericSalt: preset?.genericSalt ?? '',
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
