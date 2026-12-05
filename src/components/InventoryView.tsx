import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownUp,
  Check,
  Edit3,
  PackagePlus,
  PlusCircle,
  Search,
  X,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import {
  PRODUCT_CATEGORIES,
  type InventoryItem,
  type ProductCategory,
} from '../types/inventory';
import { findInventoryMatch } from '../utils/barcode';
import {
  calculateMarginPercent,
  calculateNetPrice,
  formatCurrency,
  formatDateShort,
  getDaysUntilExpiry,
  getExpiryState,
} from '../utils/format';

type StockFilter = 'all' | 'in_stock' | 'matched' | 'unmatched' | 'low_stock' | 'expiring_soon' | 'expired';
type SortKey = 'name' | 'stock' | 'mrp' | 'expiry';

export function InventoryView() {
  const { inventory, openInlineRegister, recordStockInward, adjustInventoryItem, showToast } = useShop();

  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<StockFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'uncategorized' | ProductCategory>('all');
  const [sortKey, setSortKey] = useState<SortKey>('stock');
  const [sortAsc, setSortAsc] = useState(false);
  const [showInwardForm, setShowInwardForm] = useState(false);

  // Stock Inward Form state
  const inwardBarcodeRef = useRef<HTMLInputElement>(null);
  const inwardQtyRef = useRef<HTMLInputElement>(null);
  const [inwardCode, setInwardCode] = useState('');
  const [inwardMatchedItem, setInwardMatchedItem] = useState<InventoryItem | undefined>(undefined);
  const [inwardName, setInwardName] = useState('');
  const [inwardCategory, setInwardCategory] = useState<ProductCategory | ''>('');
  const [inwardSalt, setInwardSalt] = useState('');
  const [inwardType, setInwardType] = useState('EAN-13');
  const [inwardPrefix, setInwardPrefix] = useState<string | null>(null);
  const [inwardBatch, setInwardBatch] = useState('');
  const [inwardExpiry, setInwardExpiry] = useState('');
  const [inwardMrp, setInwardMrp] = useState('');
  const [inwardCost, setInwardCost] = useState('');
  const [inwardDiscount, setInwardDiscount] = useState('0');
  const [inwardQty, setInwardQty] = useState('25');
  const [inwardNote, setInwardNote] = useState('');

  // Inline Quick Edit modal-less row editing for matched items
  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [editCategory, setEditCategory] = useState<ProductCategory | ''>('');
  const [editSalt, setEditSalt] = useState('');
  const [editMrp, setEditMrp] = useState('');
  const [editCost, setEditCost] = useState('');
  const [editDisc, setEditDisc] = useState('');
  const [editStock, setEditStock] = useState('');
  const [editBatch, setEditBatch] = useState('');
  const [editExpiry, setEditExpiry] = useState('');

  const handleLookupInwardBarcode = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const { item, parsed } = findInventoryMatch(trimmed, inventory);
    setInwardMatchedItem(item);
    setInwardType(item?.type ?? parsed.codeType);
    setInwardPrefix(item?.gs1_prefix ?? parsed.gs1Prefix);
    setInwardName(item?.product_name ?? parsed.suggestedName ?? '');
    setInwardCategory(item?.category ?? '');
    setInwardSalt(item?.genericSalt ?? '');
    setInwardBatch(parsed.batchNumber || item?.batchNumber || '');
    setInwardExpiry(parsed.expiryDate || item?.expiryDate || '');
    setInwardMrp(item && item.mrp > 0 ? String(item.mrp) : '');
    setInwardCost(item && item.costPrice > 0 ? String(item.costPrice) : '');
    setInwardDiscount(item ? String(item.discountPercent) : '0');
    window.setTimeout(() => inwardQtyRef.current?.focus(), 20);
  };

  const handleOpenRestockFor = (item: InventoryItem) => {
    setShowInwardForm(true);
    setInwardCode(item.code);
    handleLookupInwardBarcode(item.code);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleInwardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Math.floor(Number(inwardQty) || 0);
    const mrpVal = Number(inwardMrp) || 0;
    const costVal = Number(inwardCost) || 0;

    if (!inwardCode.trim() || !inwardName.trim() || qty <= 0 || mrpVal <= 0) {
      showToast('warning', 'Enter barcode, medicine name, MRP (>0), and received quantity (>0).');
      return;
    }

    recordStockInward({
      existingItemId: inwardMatchedItem?.id,
      code: inwardMatchedItem?.code ?? inwardCode.trim(),
      type: inwardType,
      gs1_prefix: inwardPrefix,
      product_name: inwardName.trim(),
      category: inwardCategory,
      genericSalt: inwardSalt.trim(),
      receivedQty: qty,
      batchNumber: inwardBatch.trim(),
      expiryDate: inwardExpiry,
      mrp: mrpVal,
      costPrice: costVal > 0 ? costVal : Number((mrpVal * 0.72).toFixed(2)),
      discountPercent: Math.min(100, Math.max(0, Number(inwardDiscount) || 0)),
      supplierNote: inwardNote,
    });

    setInwardCode('');
    setInwardMatchedItem(undefined);
    setInwardName('');
    setInwardCategory('');
    setInwardSalt('');
    setInwardBatch('');
    setInwardExpiry('');
    setInwardMrp('');
    setInwardCost('');
    setInwardDiscount('0');
    setInwardQty('25');
    setInwardNote('');
    inwardBarcodeRef.current?.focus();
  };

  const startInlineEdit = (item: InventoryItem) => {
    setEditingItemId(item.id);
    setEditCategory(item.category);
    setEditSalt(item.genericSalt);
    setEditMrp(String(item.mrp));
    setEditCost(String(item.costPrice));
    setEditDisc(String(item.discountPercent));
    setEditStock(String(item.stock));
    setEditBatch(item.batchNumber);
    setEditExpiry(item.expiryDate);
  };

  const saveInlineEdit = (item: InventoryItem) => {
    adjustInventoryItem(
      item.id,
      {
        category: editCategory,
        genericSalt: editSalt.trim(),
        mrp: Number(editMrp) || 0,
        costPrice: Number(editCost) || 0,
        discountPercent: Math.min(100, Math.max(0, Number(editDisc) || 0)),
        stock: Math.max(0, Math.floor(Number(editStock) || 0)),
        batchNumber: editBatch.trim(),
        expiryDate: editExpiry,
      },
      'Inline inventory edit'
    );
    setEditingItemId(null);
  };

  const counts = useMemo(() => {
    let inStock = 0;
    let matched = 0;
    let unmatched = 0;
    let lowStock = 0;
    let expiringSoon = 0;
    let expired = 0;

    for (const it of inventory) {
      if (it.stock > 0) inStock++;
      if (it.status === 'matched' && it.product_name) matched++;
      else unmatched++;
      if (it.status === 'matched' && it.stock > 0 && it.stock <= it.minStockThreshold) lowStock++;
      const exp = getExpiryState(it.expiryDate);
      if (exp === 'expiring_soon') expiringSoon++;
      if (exp === 'expired') expired++;
    }
    return { all: inventory.length, inStock, matched, unmatched, lowStock, expiringSoon, expired };
  }, [inventory]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const rows = inventory.filter((item) => {
      if (filter === 'in_stock' && item.stock <= 0) return false;
      if (filter === 'matched' && (item.status !== 'matched' || !item.product_name)) return false;
      if (filter === 'unmatched' && item.status === 'matched' && item.product_name) return false;
      if (filter === 'low_stock' && !(item.status === 'matched' && item.stock > 0 && item.stock <= item.minStockThreshold))
        return false;
      if (filter === 'expiring_soon' && getExpiryState(item.expiryDate) !== 'expiring_soon') return false;
      if (filter === 'expired' && getExpiryState(item.expiryDate) !== 'expired') return false;

      if (categoryFilter === 'uncategorized' && item.category !== '') return false;
      if (categoryFilter !== 'all' && categoryFilter !== 'uncategorized' && item.category !== categoryFilter) {
        return false;
      }

      if (!q) return true;
      return (
        (item.product_name?.toLowerCase().includes(q) ?? false) ||
        item.genericSalt.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.normalizedCode.includes(q) ||
        item.batchNumber.toLowerCase().includes(q)
      );
    });

    rows.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'name') {
        cmp = (a.product_name ?? 'zzz').localeCompare(b.product_name ?? 'zzz');
      } else if (sortKey === 'stock') {
        cmp = a.stock - b.stock;
      } else if (sortKey === 'mrp') {
        cmp = a.mrp - b.mrp;
      } else if (sortKey === 'expiry') {
        cmp = (a.expiryDate || '9999-12-31').localeCompare(b.expiryDate || '9999-12-31');
      }
      return sortAsc ? cmp : -cmp;
    });

    return rows;
  }, [categoryFilter, filter, inventory, searchQuery, sortAsc, sortKey]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(key === 'name' || key === 'expiry');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header + Stock Inward Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Inventory &amp; Stock Traceability</h1>
          <p className="text-sm text-slate-500">
            Track batch expiry, cost/MRP margins, register unmatched barcodes, and log supplier restocks.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowInwardForm((v) => !v);
            window.setTimeout(() => inwardBarcodeRef.current?.focus(), 30);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-teal-800"
        >
          <PackagePlus className="h-4 w-4" aria-hidden="true" />
          <span>{showInwardForm ? 'Hide Stock Inward Form' : 'Stock Inward / Restock'}</span>
        </button>
      </div>

      {/* Dedicated Stock Inward / Restock Form */}
      {showInwardForm && (
        <section className="rounded-2xl border-2 border-teal-600/30 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Supplier Stock Inward / Restock Entry</h2>
              <p className="text-xs text-slate-500">
                Scan a barcode or GS1 Digital Link URL to load item details, add received stock, and log an{' '}
                <span className="font-mono font-semibold text-teal-800">INWARD</span> trace entry.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowInwardForm(false)}
              aria-label="Close stock inward form"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleInwardSubmit} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="md:col-span-5">
                <label htmlFor="inward-barcode" className="block text-xs font-semibold uppercase text-slate-600">
                  Scan / Enter Barcode *
                </label>
                <div className="mt-1 flex gap-2">
                  <input
                    ref={inwardBarcodeRef}
                    id="inward-barcode"
                    type="text"
                    required
                    value={inwardCode}
                    onChange={(e) => setInwardCode(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleLookupInwardBarcode(inwardCode);
                      }
                    }}
                    placeholder="Scan EAN-13 / GS1 URL & press Enter"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => handleLookupInwardBarcode(inwardCode)}
                    className="rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
                  >
                    Lookup
                  </button>
                </div>
              </div>

              <div className="md:col-span-5">
                <label htmlFor="inward-name" className="block text-xs font-semibold uppercase text-slate-600">
                  Medicine / Product Name *
                </label>
                <input
                  id="inward-name"
                  type="text"
                  required
                  value={inwardName}
                  onChange={(e) => setInwardName(e.target.value)}
                  placeholder="Medicine name"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium"
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="inward-qty" className="block text-xs font-semibold uppercase text-slate-600">
                  Qty Received *
                </label>
                <input
                  ref={inwardQtyRef}
                  id="inward-qty"
                  type="number"
                  min="1"
                  required
                  value={inwardQty}
                  onChange={(e) => setInwardQty(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-teal-400 bg-teal-50/40 px-3 py-2 font-mono text-sm font-bold text-teal-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="inward-category" className="block text-xs font-semibold uppercase text-slate-600">
                  Category / Form
                </label>
                <select
                  id="inward-category"
                  value={inwardCategory}
                  onChange={(e) => setInwardCategory(e.target.value as ProductCategory | '')}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                >
                  <option value="">Select Category...</option>
                  {PRODUCT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="inward-salt" className="block text-xs font-semibold uppercase text-slate-600">
                  Generic / Salt
                </label>
                <input
                  id="inward-salt"
                  type="text"
                  value={inwardSalt}
                  onChange={(e) => setInwardSalt(e.target.value)}
                  placeholder="e.g. Paracetamol 650mg"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
              <div>
                <label htmlFor="inward-batch" className="block text-xs font-semibold uppercase text-slate-600">
                  Batch No.
                </label>
                <input
                  id="inward-batch"
                  type="text"
                  value={inwardBatch}
                  onChange={(e) => setInwardBatch(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="inward-expiry" className="block text-xs font-semibold uppercase text-slate-600">
                  Expiry Date
                </label>
                <input
                  id="inward-expiry"
                  type="date"
                  value={inwardExpiry}
                  onChange={(e) => setInwardExpiry(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="inward-mrp" className="block text-xs font-semibold uppercase text-slate-600">
                  MRP (₹) *
                </label>
                <input
                  id="inward-mrp"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={inwardMrp}
                  onChange={(e) => setInwardMrp(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="inward-cost" className="block text-xs font-semibold uppercase text-slate-600">
                  Cost (₹)
                </label>
                <input
                  id="inward-cost"
                  type="number"
                  step="0.01"
                  min="0"
                  value={inwardCost}
                  onChange={(e) => setInwardCost(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="inward-disc" className="block text-xs font-semibold uppercase text-slate-600">
                  Discount %
                </label>
                <input
                  id="inward-disc"
                  type="number"
                  step="0.5"
                  min="0"
                  max="100"
                  value={inwardDiscount}
                  onChange={(e) => setInwardDiscount(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="inward-note" className="block text-xs font-semibold uppercase text-slate-600">
                  Supplier / Ref
                </label>
                <input
                  id="inward-note"
                  type="text"
                  value={inwardNote}
                  onChange={(e) => setInwardNote(e.target.value)}
                  placeholder="Distributor inv #"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-xs text-slate-500">
                {inwardMatchedItem
                  ? `Existing stock: ${inwardMatchedItem.stock} units -> New total: ${
                      inwardMatchedItem.stock + (Math.floor(Number(inwardQty) || 0))
                    } units`
                  : 'New SKU will be registered and credited with received stock.'}
              </span>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2 text-sm font-bold text-white hover:bg-teal-800"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Log Stock Inward</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search inventory by medicine name, salt, category, barcode, or batch"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search medicine, generic salt, category, barcode, or batch..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-teal-600 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div>
              <label htmlFor="filter-category" className="sr-only">
                Filter by category
              </label>
              <select
                id="filter-category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'all' | 'uncategorized' | ProductCategory)}
                className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 focus:border-teal-600 focus:bg-white"
              >
                <option value="all">All Categories</option>
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value="uncategorized">Uncategorized</option>
              </select>
            </div>

            {(searchQuery || filter !== 'all' || categoryFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setFilter('all');
                  setCategoryFilter('all');
                }}
                className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 hover:bg-rose-100"
              >
                Clear Filters
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', `All (${counts.all})`],
                ['in_stock', `In Stock (${counts.inStock})`],
                ['matched', `Matched (${counts.matched})`],
                ['unmatched', `Unmatched (${counts.unmatched})`],
                ['low_stock', `Low Stock (${counts.lowStock})`],
                ['expiring_soon', `Expiring <60d (${counts.expiringSoon})`],
                ['expired', `Expired (${counts.expired})`],
              ] as [StockFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                aria-pressed={filter === key}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  filter === key
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="text-xs font-medium text-slate-500">
            Showing <strong className="text-slate-800">{filteredRows.length}</strong> of {inventory.length} items
          </span>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Medical shop inventory items with batch, expiry, pricing, and stock</caption>
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Barcode / Type
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('name')}
                    className="inline-flex items-center gap-1 font-semibold hover:text-teal-800"
                  >
                    <span>Medicine / Product</span>
                    <ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('expiry')}
                    className="inline-flex items-center gap-1 font-semibold hover:text-teal-800"
                  >
                    <span>Batch &amp; Expiry</span>
                    <ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('mrp')}
                    className="inline-flex items-center gap-1 font-semibold hover:text-teal-800"
                  >
                    <span>Pricing &amp; Margin</span>
                    <ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </th>
                <th scope="col" className="px-4 py-3 text-center font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('stock')}
                    className="inline-flex items-center gap-1 font-semibold hover:text-teal-800"
                  >
                    <span>Stock Left</span>
                    <ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map((item) => {
                const isUnmatched = item.status === 'unmatched' || !item.product_name;
                const expState = getExpiryState(item.expiryDate);
                const daysLeft = getDaysUntilExpiry(item.expiryDate);
                const isLowStock = item.status === 'matched' && item.stock > 0 && item.stock <= item.minStockThreshold;
                const net = calculateNetPrice(item.mrp, item.discountPercent);
                const margin = calculateMarginPercent(item.mrp, item.discountPercent, item.costPrice);
                const isEditing = editingItemId === item.id;

                return (
                  <tr
                    key={item.id}
                    className={`${isLowStock ? 'bg-amber-50/40' : ''} hover:bg-slate-50/80`}
                  >
                    <td className="px-4 py-3 align-top">
                      <div className="max-w-[200px] truncate font-mono text-xs font-semibold text-slate-800" title={item.code}>
                        {item.code}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                          {item.type}
                        </span>
                        {item.gs1_prefix && (
                          <span className="rounded bg-teal-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-teal-800">
                            GS1:{item.gs1_prefix}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3 align-top">
                      {isUnmatched ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                            Unmatched
                          </span>
                          <button
                            type="button"
                            onClick={() => openInlineRegister(item, false)}
                            className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1 text-xs font-bold text-white hover:bg-teal-800"
                          >
                            <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Inline Register</span>
                          </button>
                        </div>
                      ) : isEditing ? (
                        <div className="space-y-1.5">
                          <div className="font-bold text-slate-900">{item.product_name}</div>
                          <div className="flex flex-wrap gap-1.5">
                            <select
                              aria-label="Edit category"
                              value={editCategory}
                              onChange={(e) => setEditCategory(e.target.value as ProductCategory | '')}
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                            >
                              <option value="">Uncategorized</option>
                              {PRODUCT_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              aria-label="Edit generic salt"
                              value={editSalt}
                              onChange={(e) => setEditSalt(e.target.value)}
                              placeholder="Generic / Salt"
                              className="w-40 rounded border border-slate-300 px-2 py-1 text-xs"
                            />
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-slate-900">{item.product_name}</span>
                            {item.category && (
                              <span className="rounded-md bg-teal-50 px-1.5 py-0.5 text-[11px] font-semibold text-teal-800 ring-1 ring-teal-200/70">
                                {item.category}
                              </span>
                            )}
                          </div>
                          {item.genericSalt && (
                            <div className="mt-0.5 text-xs font-medium text-slate-600">{item.genericSalt}</div>
                          )}
                          <div className="text-xs text-slate-400">
                            Row #{item.source_row ?? item.id} · Updated {formatDateShort(item.updatedAt)}
                          </div>
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3 align-top">
                      {isEditing ? (
                        <div className="space-y-1">
                          <input
                            type="text"
                            aria-label="Edit batch number"
                            value={editBatch}
                            onChange={(e) => setEditBatch(e.target.value)}
                            placeholder="Batch"
                            className="w-28 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                          />
                          <input
                            type="date"
                            aria-label="Edit expiry date"
                            value={editExpiry}
                            onChange={(e) => setEditExpiry(e.target.value)}
                            className="block w-32 rounded border border-slate-300 px-2 py-1 text-xs"
                          />
                        </div>
                      ) : (
                        <div>
                          <div className="font-mono text-xs font-semibold text-slate-700">
                            {item.batchNumber ? `Batch: ${item.batchNumber}` : 'No Batch'}
                          </div>
                          <div className="mt-1">
                            {expState === 'expired' && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-800">
                                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                Expired ({formatDateShort(item.expiryDate)})
                              </span>
                            )}
                            {expState === 'expiring_soon' && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                                Expiring in {daysLeft}d ({formatDateShort(item.expiryDate)})
                              </span>
                            )}
                            {expState === 'valid' && (
                              <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                                Valid · {formatDateShort(item.expiryDate)}
                              </span>
                            )}
                            {expState === 'unknown' && <span className="text-xs text-slate-400">No expiry set</span>}
                          </div>
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3 text-right align-top">
                      {isEditing ? (
                        <div className="inline-flex flex-col items-end gap-1">
                          <div className="flex items-center gap-1 text-xs">
                            <span>MRP:</span>
                            <input
                              type="number"
                              step="0.01"
                              value={editMrp}
                              onChange={(e) => setEditMrp(e.target.value)}
                              className="w-20 rounded border border-slate-300 px-1.5 py-0.5 text-right font-mono text-xs"
                            />
                          </div>
                          <div className="flex items-center gap-1 text-xs">
                            <span>Cost:</span>
                            <input
                              type="number"
                              step="0.01"
                              value={editCost}
                              onChange={(e) => setEditCost(e.target.value)}
                              className="w-20 rounded border border-slate-300 px-1.5 py-0.5 text-right font-mono text-xs"
                            />
                          </div>
                          <div className="flex items-center gap-1 text-xs">
                            <span>Disc%:</span>
                            <input
                              type="number"
                              step="0.5"
                              value={editDisc}
                              onChange={(e) => setEditDisc(e.target.value)}
                              className="w-16 rounded border border-slate-300 px-1.5 py-0.5 text-right font-mono text-xs"
                            />
                          </div>
                        </div>
                      ) : item.mrp > 0 ? (
                        <div>
                          <div className="font-mono font-bold text-slate-900">
                            {formatCurrency(net)}{' '}
                            {item.discountPercent > 0 && (
                              <span className="text-xs font-normal text-slate-400 line-through">
                                ₹{item.mrp.toFixed(0)}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500">
                            Cost: ₹{item.costPrice.toFixed(2)} · Disc: {item.discountPercent}%
                          </div>
                          <div className="text-xs font-semibold text-emerald-700">Margin: {margin}%</div>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Not priced</span>
                      )}
                    </td>

                    <td className="px-4 py-3 text-center align-top">
                      {isEditing ? (
                        <input
                          type="number"
                          min="0"
                          aria-label="Edit stock quantity"
                          value={editStock}
                          onChange={(e) => setEditStock(e.target.value)}
                          className="w-20 rounded border border-teal-500 px-2 py-1 text-center font-mono text-sm font-bold"
                        />
                      ) : (
                        <div>
                          <span
                            className={`inline-block min-w-[3rem] rounded-lg px-2.5 py-1 font-mono text-sm font-extrabold ${
                              item.stock === 0
                                ? 'bg-slate-100 text-slate-500'
                                : isLowStock
                                  ? 'bg-rose-100 text-rose-800 ring-1 ring-rose-300'
                                  : 'bg-teal-50 text-teal-900'
                            }`}
                          >
                            {item.stock}
                          </span>
                          {isLowStock && (
                            <div className="mt-1 text-[11px] font-bold text-rose-700">Low Stock!</div>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3 text-right align-top">
                      {isEditing ? (
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => saveInlineEdit(item)}
                            className="rounded-lg bg-teal-700 px-2.5 py-1 text-xs font-bold text-white hover:bg-teal-800"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingItemId(null)}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenRestockFor(item)}
                            className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-800 hover:bg-teal-100"
                          >
                            + Inward
                          </button>
                          {!isUnmatched && (
                            <button
                              type="button"
                              onClick={() => startInlineEdit(item)}
                              aria-label={`Edit ${item.product_name}`}
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                            >
                              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}

              {filteredRows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-500">
                    No inventory records match your current search or filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
