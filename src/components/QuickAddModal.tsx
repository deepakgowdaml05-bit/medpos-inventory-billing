import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Barcode, Check, X } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import {
  PRODUCT_CATEGORIES,
  type ProductCategory,
} from '../types/inventory';
import { calculateMarginPercent, calculateNetPrice } from '../utils/format';

export function QuickAddModal() {
  const { pendingQuickAdd, closeQuickAdd, saveQuickAdd } = useShop();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const stockInputRef = useRef<HTMLInputElement>(null);

  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState<ProductCategory | ''>('');
  const [genericSalt, setGenericSalt] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [mrp, setMrp] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [discountPercent, setDiscountPercent] = useState('0');
  const [stock, setStock] = useState('10');
  const [minThreshold, setMinThreshold] = useState('8');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (pendingQuickAdd) {
      const { parsed, existingItem } = pendingQuickAdd;
      setProductName(existingItem?.product_name ?? parsed.suggestedName ?? '');
      setCategory(existingItem?.category ?? '');
      setGenericSalt(existingItem?.genericSalt ?? '');
      setBatchNumber(parsed.batchNumber || existingItem?.batchNumber || 'B-001');
      setExpiryDate(parsed.expiryDate || existingItem?.expiryDate || '');
      setMrp(existingItem && existingItem.mrp > 0 ? String(existingItem.mrp) : '');
      setCostPrice(existingItem && existingItem.costPrice > 0 ? String(existingItem.costPrice) : '');
      setDiscountPercent(existingItem ? String(existingItem.discountPercent) : '0');
      setStock(existingItem && existingItem.stock > 0 ? String(existingItem.stock) : '20');
      setMinThreshold(existingItem ? String(existingItem.minStockThreshold) : '8');
      setErrorMsg('');

      if (!dialog.open) {
        dialog.showModal();
      }

      window.setTimeout(() => {
        if (existingItem?.product_name) {
          stockInputRef.current?.focus();
          stockInputRef.current?.select();
        } else {
          nameInputRef.current?.focus();
        }
      }, 15);
    } else if (dialog.open) {
      dialog.close();
      dialog.returnValue = '';
    }
  }, [pendingQuickAdd]);

  const handleDialogClose = () => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = '';
    }
    if (pendingQuickAdd) {
      closeQuickAdd();
    }
  };

  const parsedMrp = Number(mrp) || 0;
  const parsedCost = Number(costPrice) || 0;
  const parsedDisc = Number(discountPercent) || 0;
  const netPrice = calculateNetPrice(parsedMrp, parsedDisc);
  const margin = calculateMarginPercent(parsedMrp, parsedDisc, parsedCost);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingQuickAdd) return;

    if (!productName.trim()) {
      setErrorMsg('Please enter the medicine or product name.');
      nameInputRef.current?.focus();
      return;
    }
    if (parsedMrp <= 0) {
      setErrorMsg('MRP must be greater than 0.');
      return;
    }
    const parsedStock = Math.max(0, Math.floor(Number(stock) || 0));
    if (pendingQuickAdd.addToCartAfter && parsedStock <= 0) {
      setErrorMsg('Opening stock must be at least 1 to add to the current bill.');
      return;
    }

    const { parsed, existingItem } = pendingQuickAdd;
    saveQuickAdd({
      existingItemId: existingItem?.id,
      code: existingItem?.code ?? parsed.raw,
      type: existingItem?.type ?? parsed.codeType,
      gs1_prefix: existingItem?.gs1_prefix ?? parsed.gs1Prefix,
      product_name: productName.trim(),
      category,
      genericSalt: genericSalt.trim(),
      batchNumber: batchNumber.trim(),
      expiryDate,
      mrp: parsedMrp,
      costPrice: parsedCost > 0 ? parsedCost : Number((parsedMrp * 0.72).toFixed(2)),
      discountPercent: Math.min(100, Math.max(0, parsedDisc)),
      stock: parsedStock,
      minStockThreshold: Math.max(1, Math.floor(Number(minThreshold) || 8)),
      addToCartAfter: pendingQuickAdd.addToCartAfter,
    });
  };

  const titleText =
    pendingQuickAdd?.reason === 'out_of_stock'
      ? 'Restock & Price Medicine'
      : pendingQuickAdd?.reason === 'unmatched' || pendingQuickAdd?.reason === 'inline_register'
        ? 'Register Unmatched Barcode'
        : 'Register New Barcode';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="quick-add-title"
      onClose={handleDialogClose}
      className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl"
    >
      {pendingQuickAdd && (
        <form onSubmit={handleSubmit} className="flex flex-col">
          <div className="flex items-start justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-amber-800">
                  {pendingQuickAdd.parsed.codeType}
                </span>
                {pendingQuickAdd.parsed.gs1Prefix && (
                  <span className="rounded-md bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700">
                    GS1: {pendingQuickAdd.parsed.gs1Prefix}
                  </span>
                )}
              </div>
              <h1 id="quick-add-title" className="mt-1.5 text-lg font-bold text-slate-900">
                {titleText}
              </h1>
            </div>
            <button
              type="button"
              onClick={closeQuickAdd}
              aria-label="Close registration modal"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-4 px-6 py-5">
            <div className="rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 text-xs text-teal-950">
              <div className="flex items-center gap-2 font-semibold">
                <Barcode className="h-4 w-4 text-teal-700" aria-hidden="true" />
                <span className="truncate font-mono">{pendingQuickAdd.existingItem?.code ?? pendingQuickAdd.parsed.raw}</span>
              </div>
              {pendingQuickAdd.parsed.normalizedGtin !== (pendingQuickAdd.existingItem?.code ?? pendingQuickAdd.parsed.raw) && (
                <p className="mt-1 text-teal-800">
                  Normalized GTIN: <span className="font-mono font-semibold">{pendingQuickAdd.parsed.normalizedGtin}</span>
                  {pendingQuickAdd.parsed.batchNumber && ` · Batch: ${pendingQuickAdd.parsed.batchNumber}`}
                  {pendingQuickAdd.parsed.expiryDate && ` · Exp: ${pendingQuickAdd.parsed.expiryDate}`}
                </p>
              )}
            </div>

            {errorMsg && (
              <div role="alert" className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-800">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div>
              <label htmlFor="qa-product-name" className="block text-sm font-semibold text-slate-800">
                Medicine / Product Name <span className="text-rose-600">*</span>
              </label>
              <input
                ref={nameInputRef}
                id="qa-product-name"
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="e.g. Dolo 650mg Tablet Strip (15s)"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-900 focus:border-teal-600"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="qa-category" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Category / Form
                </label>
                <select
                  id="qa-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ProductCategory | '')}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900"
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
                <label htmlFor="qa-salt" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Generic / Salt Composition
                </label>
                <input
                  id="qa-salt"
                  type="text"
                  value={genericSalt}
                  onChange={(e) => setGenericSalt(e.target.value)}
                  placeholder="e.g. Paracetamol 650mg"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="qa-batch" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Batch Number
                </label>
                <input
                  id="qa-batch"
                  type="text"
                  value={batchNumber}
                  onChange={(e) => setBatchNumber(e.target.value)}
                  placeholder="e.g. MH04426"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="qa-expiry" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Expiry Date
                </label>
                <input
                  id="qa-expiry"
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label htmlFor="qa-mrp" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  MRP (₹) <span className="text-rose-600">*</span>
                </label>
                <input
                  id="qa-mrp"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={mrp}
                  onChange={(e) => setMrp(e.target.value)}
                  placeholder="150.00"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="qa-cost" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Cost Price (₹)
                </label>
                <input
                  id="qa-cost"
                  type="number"
                  step="0.01"
                  min="0"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  placeholder="108.00"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="qa-disc" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Discount %
                </label>
                <input
                  id="qa-disc"
                  type="number"
                  step="0.5"
                  min="0"
                  max="100"
                  value={discountPercent}
                  onChange={(e) => setDiscountPercent(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="qa-stock" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Opening Stock <span className="text-rose-600">*</span>
                </label>
                <input
                  ref={stockInputRef}
                  id="qa-stock"
                  type="number"
                  min="0"
                  required
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-900"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-100 px-4 py-2.5 text-xs text-slate-700">
              <div>
                Net Selling Price:{' '}
                <strong className="text-sm text-teal-800">₹{netPrice.toFixed(2)}</strong>
              </div>
              <div>
                Estimated Margin:{' '}
                <strong className={margin >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                  {parsedCost > 0 ? `${margin}%` : 'Auto (~28%)'}
                </strong>
              </div>
              <div className="flex items-center gap-1.5">
                <label htmlFor="qa-min-stock" className="font-medium text-slate-600">
                  Low-Stock Alert ≤
                </label>
                <input
                  id="qa-min-stock"
                  type="number"
                  min="1"
                  value={minThreshold}
                  onChange={(e) => setMinThreshold(e.target.value)}
                  className="w-14 rounded border border-slate-300 bg-white px-2 py-0.5 text-center text-xs font-semibold"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
            <button
              type="button"
              onClick={closeQuickAdd}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Cancel (Esc)
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-teal-800"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>{pendingQuickAdd.addToCartAfter ? 'Save & Add to Bill (Enter)' : 'Save Registration'}</span>
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
