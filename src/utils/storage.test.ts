import { describe, expect, it } from 'vitest';
import { buildInventoryFromDataset } from '../data/seedDefaults';
import { PRODUCT_CATEGORIES, type DatasetRecord, type SaleTransaction } from '../types/inventory';
import { exportBillingToCsv, exportInventoryToCsv, parseImportedFile } from './storage';

describe('JSON/CSV import and export', () => {
  it('parses web_app_dataset.json array format', () => {
    const sample: DatasetRecord[] = [
      {
        id: 1,
        source_row: 2,
        code: '8906017290064',
        type: 'EAN-13',
        gs1_prefix: '890',
        product_name: null,
        status: 'unmatched',
      },
      {
        id: 2,
        source_row: 30,
        code: '8901296049204',
        type: 'EAN-13',
        gs1_prefix: '890',
        product_name: 'volini-55g',
        status: 'matched',
      },
    ];
    const parsed = parseImportedFile('web_app_dataset.json', JSON.stringify(sample));
    expect(parsed.kind).toBe('dataset');
    expect(parsed.dataset).toHaveLength(2);
    expect(parsed.dataset?.[0].status).toBe('unmatched');
    expect(parsed.dataset?.[1].product_name).toBe('volini-55g');
  });

  it('round-trips inventory through CSV export and import', () => {
    const inv = buildInventoryFromDataset(
      [
        {
          id: 1,
          source_row: 30,
          code: '8901296049204',
          type: 'EAN-13',
          gs1_prefix: '890',
          product_name: 'volini-55g',
          status: 'matched',
        },
      ],
      true
    );
    const csv = exportInventoryToCsv(inv);
    const reimported = parseImportedFile('medpos-inventory.csv', csv);
    expect(reimported.kind).toBe('csv_inventory');
    expect(reimported.inventory?.[0].product_name).toBe('volini-55g');
    expect(reimported.inventory?.[0].stock).toBe(24);
    expect(reimported.inventory?.[0].category).toBe('Ointment / Cream');
    expect(reimported.inventory?.[0].genericSalt).toBe('Diclofenac Diethylamine');
  });

  it('includes Powder and Liquid categories without Surgical', () => {
    expect(PRODUCT_CATEGORIES).toContain('Powder');
    expect(PRODUCT_CATEGORIES).toContain('Liquid');
    expect(PRODUCT_CATEGORIES as readonly string[]).not.toContain('Surgical');
  });

  it('exports total billing CSV with date, customer name, item bought, and bill totals', () => {
    const sampleSales: SaleTransaction[] = [
      {
        id: 'tx-1',
        billNumber: 'INV-261201-101',
        timestamp: '2026-12-01T10:30:00.000Z',
        customerName: 'Rahul Sharma',
        paymentMethod: 'UPI',
        subtotalMrp: 245,
        totalDiscount: 12.25,
        grandTotal: 232.75,
        estimatedProfit: 54.75,
        itemCount: 1,
        items: [
          {
            itemId: 1,
            code: '8901296049204',
            productName: 'volini-55g',
            batchNumber: 'VL2604A',
            expiryDate: '2028-01-20',
            mrp: 245,
            costPrice: 178,
            discountPercent: 5,
            netUnitPrice: 232.75,
            quantity: 1,
            availableStock: 24,
          },
        ],
      },
    ];

    const csv = exportBillingToCsv(sampleSales);
    expect(csv).toContain('billNumber,dateTime,customerName,paymentMethod,itemName');
    expect(csv).toContain('INV-261201-101');
    expect(csv).toContain('Rahul Sharma');
    expect(csv).toContain('volini-55g');
    expect(csv).toContain('232.75');
  });
});
