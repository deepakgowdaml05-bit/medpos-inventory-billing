import type { InventoryItem, ParsedBarcode } from '../types/inventory';

/**
 * Convert a 6-digit GS1 expiry date (YYMMDD) into ISO YYYY-MM-DD.
 * Handles GS1 day='00' by resolving to the last day of that month.
 */
export function gs1DateToIso(yymmdd: string): string {
  const clean = yymmdd.trim();
  if (!/^\d{6}$/.test(clean)) return '';
  const yy = Number(clean.slice(0, 2));
  const mm = Number(clean.slice(2, 4));
  const dd = Number(clean.slice(4, 6));
  if (mm < 1 || mm > 12) return '';

  // GS1 AI (17) uses 2000-2099 window for pharmacy dates
  const year = 2000 + yy;
  const maxDay = new Date(year, mm, 0).getDate();
  const day = dd === 0 ? maxDay : Math.min(dd, maxDay);
  if (day < 1) return '';

  return `${year}-${String(mm).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Normalize a GTIN / EAN barcode for reliable matching:
 * - Zero-padded 14-digit GTIN ('0' + 13 digits) becomes 13-digit EAN-13.
 * - Preserves 14-digit GTINs with non-zero indicator digit (e.g. '1890...').
 */
export function normalizeGtin(code: string): string {
  const trimmed = code.trim();
  if (/^0\d{13}$/.test(trimmed)) {
    return trimmed.slice(1);
  }
  return trimmed;
}

function extractPdfOrSlugName(urlStr: string): string {
  try {
    const u = new URL(urlStr);
    const parts = u.pathname.split('/').filter(Boolean);
    const last = parts[parts.length - 1] ?? '';
    if (last.toLowerCase().endsWith('.pdf') || last.toLowerCase().endsWith('.php')) {
      const base = last.replace(/\.(pdf|php)$/i, '').replace(/^preview-/i, '');
      if (base.length >= 3 && !/^\d+$/.test(base)) {
        return base
          .split(/[-_]+/)
          .filter(Boolean)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ');
      }
    }
  } catch {
    // Ignore invalid URL
  }
  return '';
}

/**
 * Parse raw scanner input (EAN-13, GTIN-14, GS1 Digital Link URL,
 * composite QR text, or URL) into structured fields.
 */
export function parseScannedBarcode(rawInput: string): ParsedBarcode {
  const raw = rawInput.trim();
  if (!raw) {
    return {
      raw: '',
      normalizedGtin: '',
      codeType: 'Unknown',
      gs1Prefix: null,
      batchNumber: '',
      expiryDate: '',
      serialNumber: '',
      suggestedName: '',
    };
  }

  // 1. GS1 Digital Link URL: .../01/<GTIN>[/10/<BATCH>][/21/<SERIAL>][?17=<YYMMDD>]
  if (/\/01\/\d{8,14}/i.test(raw)) {
    let gtin = '';
    let batchNumber = '';
    let serialNumber = '';
    let expiryRaw = '';

    try {
      const normalizedUrl = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      const url = new URL(normalizedUrl);
      const segments = url.pathname.split('/').filter(Boolean);

      for (let i = 0; i < segments.length - 1; i++) {
        const ai = segments[i];
        const val = decodeURIComponent(segments[i + 1] ?? '');
        if (ai === '01' && /^\d{8,14}$/.test(val)) {
          gtin = val;
          i++;
        } else if (ai === '10' && val) {
          batchNumber = val;
          i++;
        } else if (ai === '21' && val) {
          serialNumber = val;
          i++;
        } else if (ai === '17' && /^\d{6}$/.test(val)) {
          expiryRaw = val;
          i++;
        }
      }

      if (!batchNumber && url.searchParams.get('10')) {
        batchNumber = url.searchParams.get('10') ?? '';
      }
      if (!serialNumber && url.searchParams.get('21')) {
        serialNumber = url.searchParams.get('21') ?? '';
      }
      if (!expiryRaw && url.searchParams.get('17')) {
        expiryRaw = url.searchParams.get('17') ?? '';
      }
    } catch {
      const m01 = raw.match(/\/01\/(\d{8,14})/);
      const m10 = raw.match(/\/10\/([^/?#]+)/);
      const m21 = raw.match(/\/21\/([^/?#]+)/);
      const m17 = raw.match(/(?:[?&]17=|\/17\/)(\d{6})/);
      gtin = m01?.[1] ?? '';
      batchNumber = m10?.[1] ?? '';
      serialNumber = m21?.[1] ?? '';
      expiryRaw = m17?.[1] ?? '';
    }

    const normalizedGtin = normalizeGtin(gtin);
    const prefixSource = normalizedGtin.length === 14 ? normalizedGtin.slice(1) : normalizedGtin;
    return {
      raw,
      normalizedGtin,
      codeType: 'GS1 Digital Link',
      gs1Prefix: prefixSource.length >= 3 ? prefixSource.slice(0, 3) : null,
      batchNumber,
      expiryDate: gs1DateToIso(expiryRaw),
      serialNumber,
      suggestedName: '',
    };
  }

  // 2. Plain numeric barcode (EAN-8, UPC-A, EAN-13, GTIN-14)
  if (/^\d{8,14}$/.test(raw)) {
    const normalizedGtin = normalizeGtin(raw);
    let codeType = 'Barcode';
    if (raw.length === 14) codeType = 'GTIN-14';
    else if (raw.length === 13) codeType = 'EAN-13';
    else if (raw.length === 12) codeType = 'UPC-A';
    else if (raw.length === 8) codeType = 'EAN-8';

    const prefixSource = raw.length === 14 ? raw.slice(1) : raw;
    return {
      raw,
      normalizedGtin,
      codeType,
      gs1Prefix: prefixSource.slice(0, 3),
      batchNumber: '',
      expiryDate: '',
      serialNumber: '',
      suggestedName: '',
    };
  }

  // 3. Plain URL / QR
  if (/^https?:\/\//i.test(raw)) {
    return {
      raw,
      normalizedGtin: raw,
      codeType: 'URL / QR',
      gs1Prefix: null,
      batchNumber: '',
      expiryDate: '',
      serialNumber: '',
      suggestedName: extractPdfOrSlugName(raw),
    };
  }

  // 4. Composite QR / text with embedded GTIN or product brand info
  const embeddedGtinMatch = raw.match(/(?:^|\D)(\d{13,14})(?:\D|$)/);
  const embeddedGtin = embeddedGtinMatch ? normalizeGtin(embeddedGtinMatch[1]) : raw;
  let suggestedName = '';
  const brandMatch = raw.match(/BRAND NAME\s*:\s*([^:]+?)(?:\s+MARKETED|\s+MANUFACTURED|\s+PACK|$)/i);
  if (brandMatch) {
    suggestedName = brandMatch[1].trim();
  } else if (raw.includes(',')) {
    const firstPart = raw.split(',')[0].trim();
    if (firstPart && !/^\d+$/.test(firstPart)) {
      suggestedName = firstPart;
    }
  }

  return {
    raw,
    normalizedGtin: embeddedGtin,
    codeType: 'Composite / QR',
    gs1Prefix: /^\d{13,14}$/.test(embeddedGtin)
      ? (embeddedGtin.length === 14 ? embeddedGtin.slice(1, 4) : embeddedGtin.slice(0, 3))
      : null,
    batchNumber: '',
    expiryDate: '',
    serialNumber: '',
    suggestedName,
  };
}

/**
 * Find a matching InventoryItem using exact code OR normalized GTIN.
 */
export function findInventoryMatch(
  rawInput: string,
  inventory: InventoryItem[]
): { item: InventoryItem | undefined; parsed: ParsedBarcode } {
  const parsed = parseScannedBarcode(rawInput);
  const rawLower = parsed.raw.toLowerCase();

  // Exact code match first
  const exact = inventory.find((item) => item.code.toLowerCase() === rawLower);
  if (exact) {
    return { item: exact, parsed };
  }

  // Normalized GTIN match (handles EAN-13 <-> 0-padded GTIN-14 <-> GS1 Digital Link)
  if (parsed.normalizedGtin) {
    const gtinMatch = inventory.find(
      (item) =>
        item.normalizedCode === parsed.normalizedGtin ||
        normalizeGtin(item.code) === parsed.normalizedGtin
    );
    if (gtinMatch) {
      return { item: gtinMatch, parsed };
    }
  }

  return { item: undefined, parsed };
}
