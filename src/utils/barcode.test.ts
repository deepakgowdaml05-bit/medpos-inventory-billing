import { describe, expect, it } from 'vitest';
import { buildInventoryFromDataset } from '../data/seedDefaults';
import rawDataset from '../data/web_app_dataset.json';
import type { DatasetRecord } from '../types/inventory';
import { findInventoryMatch, gs1DateToIso, normalizeGtin, parseScannedBarcode } from './barcode';

describe('barcode & GS1 Digital Link parsing', () => {
  it('converts GS1 YYMMDD dates including day 00', () => {
    expect(gs1DateToIso('280630')).toBe('2028-06-30');
    expect(gs1DateToIso('280200')).toBe('2028-02-29'); // leap year 2028
    expect(gs1DateToIso('270400')).toBe('2027-04-30');
    expect(gs1DateToIso('bad')).toBe('');
  });

  it('normalizes zero-padded 14-digit GTIN to 13-digit EAN-13', () => {
    expect(normalizeGtin('08906077616002')).toBe('8906077616002');
    expect(normalizeGtin('18909192000050')).toBe('18909192000050');
    expect(normalizeGtin('8901296049204')).toBe('8901296049204');
  });

  it('extracts GTIN, batch, serial, and expiry from GS1 Digital Link URLs', () => {
    const url = 'https://wmpl.ttags.in/01/08906077616002/10/MH04426/21/NN6ZENXWKBXPCBE6MN?17=280630';
    const parsed = parseScannedBarcode(url);
    expect(parsed.codeType).toBe('GS1 Digital Link');
    expect(parsed.normalizedGtin).toBe('8906077616002');
    expect(parsed.gs1Prefix).toBe('890');
    expect(parsed.batchNumber).toBe('MH04426');
    expect(parsed.serialNumber).toBe('NN6ZENXWKBXPCBE6MN');
    expect(parsed.expiryDate).toBe('2028-06-30');
  });

  it('extracts embedded GTIN and suggested brand from composite QR text', () => {
    const qr =
      '8908011014318BRAND NAME : ACSIS NANO GEL MARKETED BY : SISKAN PHARMAMANUFACTURED BY : LIFE VISION HEALTHCARE PACK SIZE 30GM';
    const parsed = parseScannedBarcode(qr);
    expect(parsed.normalizedGtin).toBe('8908011014318');
    expect(parsed.gs1Prefix).toBe('890');
    expect(parsed.suggestedName).toBe('ACSIS NANO GEL');
  });

  it('matches zero-padded GTIN-14 or GS1 Digital Link against EAN-13 dataset items', () => {
    const inventory = buildInventoryFromDataset(rawDataset as DatasetRecord[], true);
    // Volini-55g in dataset is 8901296049204; scanning as 08901296049204 or GS1 URL should match
    const res1 = findInventoryMatch('08901296049204', inventory);
    expect(res1.item?.product_name).toBe('volini-55g');

    const res2 = findInventoryMatch('https://example.in/01/08901296049204/10/VL99/21/ABC?17=290115', inventory);
    expect(res2.item?.product_name).toBe('volini-55g');
    expect(res2.parsed.batchNumber).toBe('VL99');
    expect(res2.parsed.expiryDate).toBe('2029-01-15');
  });
});
