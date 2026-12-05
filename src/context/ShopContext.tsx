import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { buildInventoryFromDataset, createInitialSeedState } from '../data/seedDefaults';
import type {
  AppTab,
  AuditLogEntry,
  CartItem,
  InventoryItem,
  ParsedBarcode,
  PaymentMethod,
  ProductCategory,
  SaleTransaction,
} from '../types/inventory';
import { findInventoryMatch, normalizeGtin } from '../utils/barcode';
import { calculateNetPrice } from '../utils/format';
import { playAlertTone, playCheckoutChime, playScanBeep } from '../utils/sound';
import { loadPersistedState, parseImportedFile, savePersistedState } from '../utils/storage';

export interface ToastNotice {
  id: number;
  tone: 'success' | 'warning' | 'error' | 'info';
  message: string;
}

export interface PendingQuickAdd {
  parsed: ParsedBarcode;
  existingItem?: InventoryItem;
  reason: 'unmatched' | 'out_of_stock' | 'new_barcode' | 'inline_register';
  addToCartAfter: boolean;
}

export interface QuickAddPayload {
  existingItemId?: number;
  code: string;
  type: string;
  gs1_prefix: string | null;
  product_name: string;
  category: ProductCategory | '';
  genericSalt: string;
  batchNumber: string;
  expiryDate: string;
  mrp: number;
  costPrice: number;
  discountPercent: number;
  stock: number;
  minStockThreshold: number;
  addToCartAfter: boolean;
}

export interface StockInwardPayload {
  existingItemId?: number;
  code: string;
  type: string;
  gs1_prefix: string | null;
  product_name: string;
  category: ProductCategory | '';
  genericSalt: string;
  receivedQty: number;
  batchNumber: string;
  expiryDate: string;
  mrp: number;
  costPrice: number;
  discountPercent: number;
  supplierNote: string;
}

interface ShopContextValue {
  isHydrated: boolean;
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  inventory: InventoryItem[];
  cart: CartItem[];
  auditLogs: AuditLogEntry[];
  salesHistory: SaleTransaction[];
  soundEnabled: boolean;
  setSoundEnabled: (v: boolean) => void;
  toast: ToastNotice | null;
  showToast: (tone: ToastNotice['tone'], message: string) => void;
  pendingQuickAdd: PendingQuickAdd | null;
  closeQuickAdd: () => void;
  openInlineRegister: (item: InventoryItem, addToCartAfter?: boolean) => void;
  scanToCart: (rawInput: string) => void;
  addItemToCart: (item: InventoryItem, overrideBatch?: string, overrideExpiry?: string) => boolean;
  updateCartQty: (itemId: number, qty: number) => void;
  updateCartDiscount: (itemId: number, discountPercent: number) => void;
  removeFromCart: (itemId: number) => void;
  clearCart: () => void;
  saveQuickAdd: (payload: QuickAddPayload) => void;
  completeSale: (customerName: string, paymentMethod: PaymentMethod) => SaleTransaction | null;
  recordStockInward: (payload: StockInwardPayload) => void;
  adjustInventoryItem: (
    itemId: number,
    updates: Partial<
      Pick<
        InventoryItem,
        | 'product_name'
        | 'category'
        | 'genericSalt'
        | 'batchNumber'
        | 'expiryDate'
        | 'mrp'
        | 'costPrice'
        | 'discountPercent'
        | 'stock'
        | 'minStockThreshold'
      >
    >,
    reasonNote: string
  ) => void;
  importDataFile: (filename: string, content: string, mode: 'merge' | 'replace') => { count: number };
  resetDemoDataset: () => void;
  scannerFocusTrigger: number;
  focusScanner: () => void;
}

const ShopContext = createContext<ShopContextValue | null>(null);

export function ShopProvider({ children }: { children: React.ReactNode }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('pos');
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [salesHistory, setSalesHistory] = useState<SaleTransaction[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const [pendingQuickAdd, setPendingQuickAdd] = useState<PendingQuickAdd | null>(null);
  const [scannerFocusTrigger, setScannerFocusTrigger] = useState(0);

  const showToast = useCallback((tone: ToastNotice['tone'], message: string) => {
    setToast({ id: Date.now(), tone, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Initial load from IndexedDB / localStorage or seed from web_app_dataset.json
  useEffect(() => {
    let active = true;
    loadPersistedState().then((saved) => {
      if (!active) return;
      const seed = createInitialSeedState();
      if (saved && Array.isArray(saved.inventory) && saved.inventory.length > 0) {
        const seedByNorm = new Map(seed.inventory.map((it) => [it.normalizedCode, it]));
        const migrated = saved.inventory.map((item) => {
          const fallback = seedByNorm.get(item.normalizedCode);
          return {
            ...item,
            category: item.category !== undefined ? item.category : (fallback?.category ?? ''),
            genericSalt:
              item.genericSalt !== undefined ? item.genericSalt : (fallback?.genericSalt ?? ''),
          };
        });
        setInventory(migrated);
        setAuditLogs(saved.auditLogs ?? []);
        setSalesHistory(saved.salesHistory ?? []);
        setSoundEnabled(saved.soundEnabled ?? true);
      } else {
        setInventory(seed.inventory);
        setAuditLogs(seed.auditLogs);
        setSalesHistory([]);
      }
      setIsHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist on changes once hydrated
  useEffect(() => {
    if (!isHydrated) return;
    savePersistedState({ inventory, auditLogs, salesHistory, soundEnabled });
  }, [isHydrated, inventory, auditLogs, salesHistory, soundEnabled]);

  const focusScanner = useCallback(() => {
    setScannerFocusTrigger((n) => n + 1);
  }, []);

  const addItemToCart = useCallback(
    (item: InventoryItem, overrideBatch?: string, overrideExpiry?: string): boolean => {
      if (item.stock <= 0) {
        playAlertTone(soundEnabled);
        showToast('warning', `${item.product_name ?? item.code} is out of stock.`);
        return false;
      }

      const existing = cart.find((c) => c.itemId === item.id);
      if (existing && existing.quantity >= item.stock) {
        playAlertTone(soundEnabled);
        showToast('warning', `Max available stock (${item.stock}) reached for ${item.product_name}.`);
        return false;
      }

      const netUnitPrice = calculateNetPrice(item.mrp, item.discountPercent);
      const batch = overrideBatch || item.batchNumber || '—';
      const expiry = overrideExpiry || item.expiryDate || '';

      setCart((prev) => {
        const idx = prev.findIndex((c) => c.itemId === item.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = {
            ...next[idx],
            quantity: next[idx].quantity + 1,
            batchNumber: batch !== '—' ? batch : next[idx].batchNumber,
            expiryDate: expiry || next[idx].expiryDate,
            availableStock: item.stock,
          };
          return next;
        }
        return [
          ...prev,
          {
            itemId: item.id,
            code: item.code,
            productName: item.product_name ?? item.code,
            batchNumber: batch,
            expiryDate: expiry,
            mrp: item.mrp,
            costPrice: item.costPrice,
            discountPercent: item.discountPercent,
            netUnitPrice,
            quantity: 1,
            availableStock: item.stock,
          },
        ];
      });

      playScanBeep(soundEnabled);
      showToast('success', `Added ${item.product_name ?? item.code} (${batch !== '—' ? `Batch ${batch}` : '1 unit'})`);
      return true;
    },
    [cart, showToast, soundEnabled]
  );

  const scanToCart = useCallback(
    (rawInput: string) => {
      const trimmed = rawInput.trim();
      if (!trimmed) return;

      const { item, parsed } = findInventoryMatch(trimmed, inventory);

      if (!item) {
        playAlertTone(soundEnabled);
        setPendingQuickAdd({
          parsed,
          reason: 'new_barcode',
          addToCartAfter: true,
        });
        return;
      }

      if (item.status === 'unmatched' || !item.product_name) {
        playAlertTone(soundEnabled);
        setPendingQuickAdd({
          parsed: {
            ...parsed,
            codeType: parsed.codeType === 'Unknown' ? item.type : parsed.codeType,
            gs1Prefix: parsed.gs1Prefix ?? item.gs1_prefix,
          },
          existingItem: item,
          reason: 'unmatched',
          addToCartAfter: true,
        });
        return;
      }

      if (item.mrp <= 0 || item.stock <= 0) {
        playAlertTone(soundEnabled);
        setPendingQuickAdd({
          parsed: {
            ...parsed,
            suggestedName: item.product_name,
            batchNumber: parsed.batchNumber || item.batchNumber,
            expiryDate: parsed.expiryDate || item.expiryDate,
          },
          existingItem: item,
          reason: 'out_of_stock',
          addToCartAfter: true,
        });
        return;
      }

      addItemToCart(item, parsed.batchNumber || undefined, parsed.expiryDate || undefined);
    },
    [addItemToCart, inventory, soundEnabled]
  );

  const openInlineRegister = useCallback((item: InventoryItem, addToCartAfter = false) => {
    const { parsed } = findInventoryMatch(item.code, [item]);
    setPendingQuickAdd({
      parsed: {
        ...parsed,
        suggestedName: item.product_name ?? parsed.suggestedName,
        batchNumber: item.batchNumber || parsed.batchNumber,
        expiryDate: item.expiryDate || parsed.expiryDate,
      },
      existingItem: item,
      reason: item.status === 'unmatched' || !item.product_name ? 'inline_register' : 'out_of_stock',
      addToCartAfter,
    });
  }, []);

  const closeQuickAdd = useCallback(() => {
    setPendingQuickAdd(null);
    focusScanner();
  }, [focusScanner]);

  const saveQuickAdd = useCallback(
    (payload: QuickAddPayload) => {
      const nowIso = new Date().toISOString();
      const normCode = normalizeGtin(payload.code);
      const existingIdx =
        payload.existingItemId !== undefined
          ? inventory.findIndex((it) => it.id === payload.existingItemId)
          : inventory.findIndex((it) => it.normalizedCode === normCode || it.code === payload.code);

      let savedItem: InventoryItem;
      let logEntry: AuditLogEntry;
      let nextInventory: InventoryItem[];

      if (existingIdx >= 0) {
        const old = inventory[existingIdx];
        savedItem = {
          ...old,
          product_name: payload.product_name.trim(),
          status: 'matched',
          category: payload.category,
          genericSalt: payload.genericSalt.trim(),
          batchNumber: payload.batchNumber.trim(),
          expiryDate: payload.expiryDate,
          mrp: payload.mrp,
          costPrice: payload.costPrice,
          discountPercent: payload.discountPercent,
          stock: payload.stock,
          minStockThreshold: payload.minStockThreshold,
          updatedAt: nowIso,
        };
        logEntry = {
          id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: nowIso,
          action: old.status === 'unmatched' || !old.product_name ? 'REGISTERED' : 'INWARD',
          itemId: savedItem.id,
          code: savedItem.code,
          productName: savedItem.product_name ?? savedItem.code,
          deltaQty: savedItem.stock - old.stock,
          previousStock: old.stock,
          newStock: savedItem.stock,
          batchNumber: savedItem.batchNumber,
          expiryDate: savedItem.expiryDate,
          mrp: savedItem.mrp,
          costPrice: savedItem.costPrice,
          note:
            old.status === 'unmatched'
              ? 'Inline registration from scanned barcode'
              : 'Quick restock & pricing saved',
        };
        nextInventory = [...inventory];
        nextInventory[existingIdx] = savedItem;
      } else {
        const nextId = inventory.reduce((max, it) => Math.max(max, it.id), 0) + 1;
        savedItem = {
          id: nextId,
          source_row: null,
          code: payload.code.trim(),
          normalizedCode: normCode,
          type: payload.type,
          gs1_prefix: payload.gs1_prefix,
          product_name: payload.product_name.trim(),
          status: 'matched',
          category: payload.category,
          genericSalt: payload.genericSalt.trim(),
          batchNumber: payload.batchNumber.trim(),
          expiryDate: payload.expiryDate,
          mrp: payload.mrp,
          costPrice: payload.costPrice,
          discountPercent: payload.discountPercent,
          stock: payload.stock,
          minStockThreshold: payload.minStockThreshold,
          updatedAt: nowIso,
        };
        logEntry = {
          id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: nowIso,
          action: 'REGISTERED',
          itemId: savedItem.id,
          code: savedItem.code,
          productName: savedItem.product_name ?? savedItem.code,
          deltaQty: savedItem.stock,
          previousStock: 0,
          newStock: savedItem.stock,
          batchNumber: savedItem.batchNumber,
          expiryDate: savedItem.expiryDate,
          mrp: savedItem.mrp,
          costPrice: savedItem.costPrice,
          note: 'New barcode registered at counter',
        };
        nextInventory = [savedItem, ...inventory];
      }

      setInventory(nextInventory);
      setAuditLogs((prev) => [logEntry, ...prev]);
      setPendingQuickAdd(null);

      if (payload.addToCartAfter && savedItem.stock > 0) {
        addItemToCart(savedItem);
      } else {
        playScanBeep(soundEnabled);
        showToast('success', `Saved ${payload.product_name.trim()} to inventory`);
      }
      focusScanner();
    },
    [addItemToCart, focusScanner, inventory, showToast, soundEnabled]
  );

  const updateCartQty = useCallback(
    (itemId: number, qty: number) => {
      if (qty <= 0) {
        setCart((prev) => prev.filter((c) => c.itemId !== itemId));
        return;
      }
      setCart((prev) =>
        prev.map((c) => {
          if (c.itemId !== itemId) return c;
          const clamped = Math.min(qty, c.availableStock);
          if (qty > c.availableStock) {
            showToast('warning', `Stock limit (${c.availableStock}) reached for ${c.productName}`);
          }
          return { ...c, quantity: clamped };
        })
      );
    },
    [showToast]
  );

  const updateCartDiscount = useCallback((itemId: number, discountPercent: number) => {
    const clampedDisc = Math.min(100, Math.max(0, discountPercent));
    setCart((prev) =>
      prev.map((c) =>
        c.itemId === itemId
          ? {
              ...c,
              discountPercent: clampedDisc,
              netUnitPrice: calculateNetPrice(c.mrp, clampedDisc),
            }
          : c
      )
    );
  }, []);

  const removeFromCart = useCallback((itemId: number) => {
    setCart((prev) => prev.filter((c) => c.itemId !== itemId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    focusScanner();
  }, [focusScanner]);

  const completeSale = useCallback(
    (customerName: string, paymentMethod: PaymentMethod): SaleTransaction | null => {
      if (cart.length === 0) return null;

      const nowIso = new Date().toISOString();
      const billNumber = `INV-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${String(
        salesHistory.length + 101
      )}`;

      const subtotalMrp = Number(cart.reduce((s, c) => s + c.mrp * c.quantity, 0).toFixed(2));
      const grandTotal = Number(cart.reduce((s, c) => s + c.netUnitPrice * c.quantity, 0).toFixed(2));
      const totalDiscount = Number((subtotalMrp - grandTotal).toFixed(2));
      const estimatedProfit = Number(
        cart.reduce((s, c) => s + (c.netUnitPrice - c.costPrice) * c.quantity, 0).toFixed(2)
      );
      const itemCount = cart.reduce((s, c) => s + c.quantity, 0);

      const newLogs: AuditLogEntry[] = [];
      const nextInventory = inventory.map((inv) => {
        const sold = cart.find((c) => c.itemId === inv.id);
        if (!sold) return inv;
        const newStock = Math.max(0, inv.stock - sold.quantity);
        newLogs.push({
          id: `sale-${Date.now()}-${inv.id}-${Math.random().toString(36).slice(2, 5)}`,
          timestamp: nowIso,
          action: 'SALE',
          itemId: inv.id,
          code: inv.code,
          productName: inv.product_name ?? sold.productName,
          deltaQty: -sold.quantity,
          previousStock: inv.stock,
          newStock,
          batchNumber: sold.batchNumber,
          expiryDate: sold.expiryDate,
          mrp: sold.netUnitPrice,
          costPrice: inv.costPrice,
          note: `Sold on ${billNumber} (${paymentMethod})`,
        });
        return {
          ...inv,
          stock: newStock,
          updatedAt: nowIso,
        };
      });

      setInventory(nextInventory);
      if (newLogs.length > 0) {
        setAuditLogs((prev) => [...newLogs, ...prev]);
      }

      const transaction: SaleTransaction = {
        id: `tx-${Date.now()}`,
        billNumber,
        timestamp: nowIso,
        customerName: customerName.trim() || 'Walk-in Customer',
        paymentMethod,
        items: cart,
        subtotalMrp,
        totalDiscount,
        grandTotal,
        estimatedProfit,
        itemCount,
      };

      setSalesHistory((prev) => [transaction, ...prev]);
      setCart([]);
      playCheckoutChime(soundEnabled);
      showToast('success', `Bill ${billNumber} completed! Stock deducted.`);
      return transaction;
    },
    [cart, inventory, salesHistory.length, showToast, soundEnabled]
  );

  const recordStockInward = useCallback(
    (payload: StockInwardPayload) => {
      const nowIso = new Date().toISOString();
      const normCode = normalizeGtin(payload.code);
      const idx =
        payload.existingItemId !== undefined
          ? inventory.findIndex((it) => it.id === payload.existingItemId)
          : inventory.findIndex((it) => it.normalizedCode === normCode || it.code === payload.code);

      let logEntry: AuditLogEntry;
      let nextInventory: InventoryItem[];

      if (idx >= 0) {
        const old = inventory[idx];
        const newStock = old.stock + payload.receivedQty;
        const updated: InventoryItem = {
          ...old,
          product_name: payload.product_name.trim() || old.product_name,
          status: 'matched',
          category: payload.category || old.category,
          genericSalt: payload.genericSalt.trim() || old.genericSalt,
          batchNumber: payload.batchNumber.trim() || old.batchNumber,
          expiryDate: payload.expiryDate || old.expiryDate,
          mrp: payload.mrp,
          costPrice: payload.costPrice,
          discountPercent: payload.discountPercent,
          stock: newStock,
          updatedAt: nowIso,
        };
        logEntry = {
          id: `inward-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: nowIso,
          action: 'INWARD',
          itemId: updated.id,
          code: updated.code,
          productName: updated.product_name ?? updated.code,
          deltaQty: payload.receivedQty,
          previousStock: old.stock,
          newStock,
          batchNumber: updated.batchNumber,
          expiryDate: updated.expiryDate,
          mrp: updated.mrp,
          costPrice: updated.costPrice,
          note: payload.supplierNote.trim() || 'Supplier restock inward',
        };
        nextInventory = [...inventory];
        nextInventory[idx] = updated;
      } else {
        const nextId = inventory.reduce((max, it) => Math.max(max, it.id), 0) + 1;
        const created: InventoryItem = {
          id: nextId,
          source_row: null,
          code: payload.code.trim(),
          normalizedCode: normCode,
          type: payload.type,
          gs1_prefix: payload.gs1_prefix,
          product_name: payload.product_name.trim(),
          status: 'matched',
          category: payload.category,
          genericSalt: payload.genericSalt.trim(),
          batchNumber: payload.batchNumber.trim(),
          expiryDate: payload.expiryDate,
          mrp: payload.mrp,
          costPrice: payload.costPrice,
          discountPercent: payload.discountPercent,
          stock: payload.receivedQty,
          minStockThreshold: 8,
          updatedAt: nowIso,
        };
        logEntry = {
          id: `inward-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: nowIso,
          action: 'INWARD',
          itemId: created.id,
          code: created.code,
          productName: created.product_name ?? created.code,
          deltaQty: payload.receivedQty,
          previousStock: 0,
          newStock: payload.receivedQty,
          batchNumber: created.batchNumber,
          expiryDate: created.expiryDate,
          mrp: created.mrp,
          costPrice: created.costPrice,
          note: payload.supplierNote.trim() || 'New SKU inward entry',
        };
        nextInventory = [created, ...inventory];
      }

      setInventory(nextInventory);
      setAuditLogs((prev) => [logEntry, ...prev]);
      playScanBeep(soundEnabled);
      showToast('success', `Inward +${payload.receivedQty} units logged for ${payload.product_name}`);
    },
    [inventory, showToast, soundEnabled]
  );

  const adjustInventoryItem = useCallback(
    (
      itemId: number,
      updates: Partial<
        Pick<
          InventoryItem,
          | 'product_name'
          | 'category'
          | 'genericSalt'
          | 'batchNumber'
          | 'expiryDate'
          | 'mrp'
          | 'costPrice'
          | 'discountPercent'
          | 'stock'
          | 'minStockThreshold'
        >
      >,
      reasonNote: string
    ) => {
      const nowIso = new Date().toISOString();
      let logEntry: AuditLogEntry | null = null;

      const nextInventory = inventory.map((item) => {
        if (item.id !== itemId) return item;
        const nextStock = updates.stock !== undefined ? Math.max(0, updates.stock) : item.stock;
        const nextName =
          updates.product_name !== undefined ? updates.product_name?.trim() || null : item.product_name;
        const updated: InventoryItem = {
          ...item,
          ...updates,
          product_name: nextName,
          status: nextName ? 'matched' : item.status,
          stock: nextStock,
          updatedAt: nowIso,
        };
        logEntry = {
          id: `adj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: nowIso,
          action: 'ADJUSTMENT',
          itemId: updated.id,
          code: updated.code,
          productName: updated.product_name ?? updated.code,
          deltaQty: updated.stock - item.stock,
          previousStock: item.stock,
          newStock: updated.stock,
          batchNumber: updated.batchNumber,
          expiryDate: updated.expiryDate,
          mrp: updated.mrp,
          costPrice: updated.costPrice,
          note: reasonNote.trim() || 'Manual inventory adjustment',
        };
        return updated;
      });

      setInventory(nextInventory);
      if (logEntry) {
        setAuditLogs((prev) => [logEntry!, ...prev]);
      }
      showToast('info', 'Inventory item updated & logged.');
    },
    [inventory, showToast]
  );

  const importDataFile = useCallback(
    (filename: string, content: string, mode: 'merge' | 'replace'): { count: number } => {
      const parsed = parseImportedFile(filename, content);
      const nowIso = new Date().toISOString();
      let importedCount = 0;

      if (parsed.kind === 'full_backup' && parsed.inventory) {
        importedCount = parsed.inventory.length;
        if (mode === 'replace') {
          setInventory(parsed.inventory);
          setAuditLogs([
            {
              id: `import-${Date.now()}`,
              timestamp: nowIso,
              action: 'IMPORT',
              itemId: null,
              code: filename,
              productName: `Restored ${importedCount} SKUs`,
              deltaQty: 0,
              previousStock: 0,
              newStock: 0,
              note: `Full backup restored from ${filename}`,
            },
            ...(parsed.auditLogs ?? []),
          ]);
          setSalesHistory(parsed.salesHistory ?? []);
        } else {
          setInventory((prev) => {
            const byNorm = new Map(prev.map((it) => [it.normalizedCode, it]));
            for (const incoming of parsed.inventory!) {
              const norm = normalizeGtin(incoming.code);
              if (!byNorm.has(norm)) {
                byNorm.set(norm, { ...incoming, normalizedCode: norm });
              }
            }
            return Array.from(byNorm.values());
          });
          setAuditLogs((prev) => [
            {
              id: `import-${Date.now()}`,
              timestamp: nowIso,
              action: 'IMPORT',
              itemId: null,
              code: filename,
              productName: `Merged ${importedCount} SKUs`,
              deltaQty: 0,
              previousStock: 0,
              newStock: 0,
              note: `Merged backup from ${filename}`,
            },
            ...prev,
          ]);
        }
        showToast('success', `Imported ${importedCount} records from ${filename}`);
        return { count: importedCount };
      }

      const incomingItems: InventoryItem[] =
        parsed.kind === 'csv_inventory' && parsed.inventory
          ? parsed.inventory
          : buildInventoryFromDataset(parsed.dataset ?? [], false);

      importedCount = incomingItems.length;

      if (mode === 'replace') {
        setInventory(incomingItems);
        setCart([]);
      } else {
        setInventory((prev) => {
          const byNorm = new Map(prev.map((it) => [it.normalizedCode, it]));
          let maxId = prev.reduce((m, it) => Math.max(m, it.id), 0);
          for (const item of incomingItems) {
            const existing = byNorm.get(item.normalizedCode);
            if (!existing) {
              maxId += 1;
              byNorm.set(item.normalizedCode, { ...item, id: maxId });
            } else if (!existing.product_name && item.product_name) {
              byNorm.set(item.normalizedCode, {
                ...existing,
                product_name: item.product_name,
                status: 'matched',
                updatedAt: nowIso,
              });
            }
          }
          return Array.from(byNorm.values());
        });
      }

      setAuditLogs((prev) => [
        {
          id: `import-${Date.now()}`,
          timestamp: nowIso,
          action: 'IMPORT',
          itemId: null,
          code: filename,
          productName: `${importedCount} Dataset Rows`,
          deltaQty: 0,
          previousStock: 0,
          newStock: 0,
          note: `${mode === 'replace' ? 'Replaced' : 'Merged'} dataset from ${filename}`,
        },
        ...prev,
      ]);
      showToast('success', `Imported ${importedCount} dataset rows from ${filename}`);
      return { count: importedCount };
    },
    [showToast]
  );

  const resetDemoDataset = useCallback(() => {
    const seed = createInitialSeedState();
    setInventory(seed.inventory);
    setAuditLogs(seed.auditLogs);
    setSalesHistory([]);
    setCart([]);
    showToast('info', 'Reset to default web_app_dataset.json seed data.');
  }, [showToast]);

  const value = useMemo<ShopContextValue>(
    () => ({
      isHydrated,
      activeTab,
      setActiveTab,
      inventory,
      cart,
      auditLogs,
      salesHistory,
      soundEnabled,
      setSoundEnabled,
      toast,
      showToast,
      pendingQuickAdd,
      closeQuickAdd,
      openInlineRegister,
      scanToCart,
      addItemToCart,
      updateCartQty,
      updateCartDiscount,
      removeFromCart,
      clearCart,
      saveQuickAdd,
      completeSale,
      recordStockInward,
      adjustInventoryItem,
      importDataFile,
      resetDemoDataset,
      scannerFocusTrigger,
      focusScanner,
    }),
    [
      isHydrated,
      activeTab,
      inventory,
      cart,
      auditLogs,
      salesHistory,
      soundEnabled,
      toast,
      showToast,
      pendingQuickAdd,
      closeQuickAdd,
      openInlineRegister,
      scanToCart,
      addItemToCart,
      updateCartQty,
      updateCartDiscount,
      removeFromCart,
      clearCart,
      saveQuickAdd,
      completeSale,
      recordStockInward,
      adjustInventoryItem,
      importDataFile,
      resetDemoDataset,
      scannerFocusTrigger,
      focusScanner,
    ]
  );

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop(): ShopContextValue {
  const ctx = useContext(ShopContext);
  if (!ctx) {
    throw new Error('useShop must be used inside <ShopProvider>');
  }
  return ctx;
}
