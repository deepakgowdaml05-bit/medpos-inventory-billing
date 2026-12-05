import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Barcode,
  CheckCircle2,
  CreditCard,
  FileDown,
  FileSpreadsheet,
  Minus,
  Plus,
  Printer,
  Receipt,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import type { InventoryItem, PaymentMethod, SaleTransaction } from '../types/inventory';
import {
  calculateNetPrice,
  formatCurrency,
  formatDateShort,
  formatDateTime,
  getExpiryState,
} from '../utils/format';
import { downloadTotalBillingPdf } from '../utils/pdfExport';
import { exportBillingToCsv, triggerFileDownload } from '../utils/storage';

interface PosBillingViewProps {
  onShowReceipt: (tx: SaleTransaction) => void;
}

const SAMPLE_SCANS = [
  { label: 'EAN-13: Volini 55g', code: '8901296049204' },
  { label: 'EAN-13: Shelcal 500', code: '8903855091686' },
  {
    label: 'GS1 Digital Link (Batch+Exp)',
    code: 'https://wmpl.ttags.in/01/08906077616002/10/MH04426/21/NN6ZENXWKBXPCBE6MN?17=280630',
  },
  { label: 'Unmatched QR', code: '8906017290064' },
];

export function PosBillingView({ onShowReceipt }: PosBillingViewProps) {
  const {
    inventory,
    cart,
    salesHistory,
    scanToCart,
    addItemToCart,
    openInlineRegister,
    updateCartQty,
    updateCartDiscount,
    removeFromCart,
    clearCart,
    completeSale,
    scannerFocusTrigger,
    pendingQuickAdd,
  } = useShop();

  const scannerInputRef = useRef<HTMLInputElement>(null);
  const [scanInput, setScanInput] = useState('');
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const [customerName, setCustomerName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');

  // Auto-focus scanner on mount and when triggered (F2 / modal close)
  useEffect(() => {
    if (!pendingQuickAdd) {
      scannerInputRef.current?.focus();
    }
  }, [scannerFocusTrigger, pendingQuickAdd]);

  const subtotalMrp = useMemo(
    () => cart.reduce((sum, item) => sum + item.mrp * item.quantity, 0),
    [cart]
  );
  const grandTotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.netUnitPrice * item.quantity, 0),
    [cart]
  );
  const totalDiscount = Math.max(0, subtotalMrp - grandTotal);
  const totalUnits = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  // Global keyboard shortcuts: F2 focuses scanner, Ctrl+Enter completes bill
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        scannerInputRef.current?.focus();
        scannerInputRef.current?.select();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        if (cart.length > 0 && !pendingQuickAdd) {
          e.preventDefault();
          const tx = completeSale(customerName, paymentMethod);
          if (tx) {
            setCustomerName('');
            onShowReceipt(tx);
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cart.length, completeSale, customerName, onShowReceipt, paymentMethod, pendingQuickAdd]);

  // Live name / barcode search suggestions when user types text (not an instant full URL)
  const suggestions = useMemo(() => {
    const q = scanInput.trim().toLowerCase();
    if (q.length < 2 || q.startsWith('http://') || q.startsWith('https://')) {
      return [];
    }
    return inventory
      .filter((item) => {
        const nameMatch = item.product_name?.toLowerCase().includes(q);
        const saltMatch = item.genericSalt.toLowerCase().includes(q);
        const catMatch = item.category.toLowerCase().includes(q);
        const codeMatch = item.code.toLowerCase().includes(q) || item.normalizedCode.includes(q);
        return Boolean(nameMatch || saltMatch || catMatch || codeMatch);
      })
      .slice(0, 7);
  }, [inventory, scanInput]);

  useEffect(() => {
    setActiveMatchIdx(0);
  }, [suggestions.length]);

  const handleSelectSuggestion = (item: InventoryItem) => {
    setScanInput('');
    if (item.status === 'unmatched' || !item.product_name || item.mrp <= 0 || item.stock <= 0) {
      openInlineRegister(item, true);
    } else {
      addItemToCart(item);
    }
    scannerInputRef.current?.focus();
  };

  const handleScannerKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && suggestions.length > 0) {
      e.preventDefault();
      setActiveMatchIdx((i) => (i + 1) % suggestions.length);
      return;
    }
    if (e.key === 'ArrowUp' && suggestions.length > 0) {
      e.preventDefault();
      setActiveMatchIdx((i) => (i - 1 + suggestions.length) % suggestions.length);
      return;
    }
    if (e.key === 'Escape') {
      setScanInput('');
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const trimmed = scanInput.trim();
      if (!trimmed) return;

      // If input looks like a scanned barcode/URL/GTIN, route directly through normalized scanner
      const looksLikeCode = /^\d{6,14}$/.test(trimmed) || /^https?:\/\//i.test(trimmed) || trimmed.includes('/01/');
      if (looksLikeCode || suggestions.length === 0) {
        setScanInput('');
        scanToCart(trimmed);
      } else {
        const chosen = suggestions[activeMatchIdx] ?? suggestions[0];
        if (chosen) {
          handleSelectSuggestion(chosen);
        }
      }
    }
  };

  const handleCompleteBill = () => {
    const tx = completeSale(customerName, paymentMethod);
    if (tx) {
      setCustomerName('');
      onShowReceipt(tx);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left 8 Columns: Scanner + Active Cart */}
      <div className="space-y-4 lg:col-span-8">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="pos-scanner-input" className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <Barcode className="h-5 w-5 text-teal-700" aria-hidden="true" />
              <span>Scan Barcode / GS1 QR or Search Medicine</span>
            </label>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">
              Scanner Ready (Press F2)
            </span>
          </div>

          <div className="relative mt-2.5">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  ref={scannerInputRef}
                  id="pos-scanner-input"
                  type="text"
                  autoFocus
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  onKeyDown={handleScannerKeyDown}
                  placeholder="Scan EAN-13, GTIN-14, GS1 Digital Link URL, or type medicine name..."
                  className="w-full rounded-xl border-2 border-teal-600/40 bg-slate-50 py-3 pl-11 pr-4 font-mono text-sm font-medium text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-teal-700 focus:bg-white"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const v = scanInput.trim();
                  if (v) {
                    setScanInput('');
                    scanToCart(v);
                    scannerInputRef.current?.focus();
                  }
                }}
                className="rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white shadow-xs hover:bg-teal-800"
              >
                Scan / Add
              </button>
            </div>

            {/* Live Search Dropdown */}
            {suggestions.length > 0 && (
              <ul
                role="listbox"
                aria-label="Matching medicines"
                className="absolute left-0 right-0 z-20 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl"
              >
                {suggestions.map((item, idx) => {
                  const isUnmatched = item.status === 'unmatched' || !item.product_name;
                  const net = calculateNetPrice(item.mrp, item.discountPercent);
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={idx === activeMatchIdx}
                        onClick={() => handleSelectSuggestion(item)}
                        className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm transition-colors ${
                          idx === activeMatchIdx ? 'bg-teal-50 text-teal-950' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate font-semibold text-slate-900">
                              {item.product_name ?? 'Unmatched Barcode'}
                            </span>
                            {item.category && (
                              <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[11px] font-semibold text-teal-800">
                                {item.category}
                              </span>
                            )}
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                              {item.type}
                            </span>
                          </div>
                          <div className="truncate font-mono text-xs text-slate-500">
                            {item.code}
                            {item.genericSalt ? ` · ${item.genericSalt}` : ''}
                            {item.batchNumber ? ` · Batch: ${item.batchNumber}` : ''}
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          {isUnmatched ? (
                            <span className="rounded-md bg-amber-100 px-2 py-1 text-xs font-bold text-amber-800">
                              Register Now
                            </span>
                          ) : item.stock <= 0 || item.mrp <= 0 ? (
                            <span className="rounded-md bg-rose-100 px-2 py-1 text-xs font-bold text-rose-800">
                              Restock / Price
                            </span>
                          ) : (
                            <div>
                              <div className="font-mono text-sm font-bold text-teal-800">{formatCurrency(net)}</div>
                              <div className="text-xs text-slate-500">Stock: {item.stock}</div>
                            </div>
                          )}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Quick-Test Scanner Chips */}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-500">
              <Sparkles className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              Test Scan:
            </span>
            {SAMPLE_SCANS.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => {
                  scanToCart(sample.code);
                  scannerInputRef.current?.focus();
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 transition-colors hover:border-teal-300 hover:bg-teal-50 hover:text-teal-900"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </section>

        {/* Active Bill Cart Table */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
            <h1 className="text-base font-bold text-slate-900">
              Active Bill ({cart.length} {cart.length === 1 ? 'SKU' : 'SKUs'} · {totalUnits} units)
            </h1>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="text-xs font-semibold text-rose-700 hover:text-rose-900 hover:underline"
              >
                Clear Cart
              </button>
            )}
          </div>

          {cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
                <Barcode className="h-7 w-7" aria-hidden="true" />
              </div>
              <p className="mt-3 text-base font-semibold text-slate-800">Ready for Next Customer</p>
              <p className="mt-1 max-w-md text-sm text-slate-500">
                Scan any medicine barcode or GS1 Digital Link QR code above, or use the quick-test buttons to add
                items to the bill.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <caption className="sr-only">Current POS bill cart items</caption>
                <thead className="border-b border-slate-200 bg-slate-50/70 text-xs uppercase tracking-wide text-slate-600">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Medicine / Batch
                    </th>
                    <th scope="col" className="px-3 py-3 text-right font-semibold">
                      MRP
                    </th>
                    <th scope="col" className="px-3 py-3 text-center font-semibold">
                      Disc %
                    </th>
                    <th scope="col" className="px-3 py-3 text-right font-semibold">
                      Net Rate
                    </th>
                    <th scope="col" className="px-3 py-3 text-center font-semibold">
                      Quantity
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">
                      Amount
                    </th>
                    <th scope="col" className="px-3 py-3 text-right font-semibold">
                      <span className="sr-only">Remove</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cart.map((item) => {
                    const expState = getExpiryState(item.expiryDate);
                    return (
                      <tr key={item.itemId} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{item.productName}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                            <span className="font-mono">{item.code.length > 26 ? `${item.code.slice(0, 26)}…` : item.code}</span>
                            {item.batchNumber !== '—' && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                                B: {item.batchNumber}
                              </span>
                            )}
                            {item.expiryDate && (
                              <span
                                className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                                  expState === 'expired'
                                    ? 'bg-rose-100 text-rose-800'
                                    : expState === 'expiring_soon'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-emerald-50 text-emerald-800'
                                }`}
                              >
                                Exp: {formatDateShort(item.expiryDate)}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-slate-600">
                          ₹{item.mrp.toFixed(2)}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <input
                            type="number"
                            aria-label={`Discount percent for ${item.productName}`}
                            min="0"
                            max="100"
                            step="1"
                            value={item.discountPercent}
                            onChange={(e) => updateCartDiscount(item.itemId, Number(e.target.value) || 0)}
                            className="w-14 rounded-md border border-slate-300 bg-white px-1.5 py-1 text-center font-mono text-xs font-semibold text-slate-800"
                          />
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold text-slate-900">
                          ₹{item.netUnitPrice.toFixed(2)}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-col items-center gap-1">
                            <div className="inline-flex items-center rounded-lg border border-slate-300 bg-white">
                              <button
                                type="button"
                                aria-label={`Decrease quantity of ${item.productName}`}
                                onClick={() => updateCartQty(item.itemId, item.quantity - 1)}
                                className="px-2 py-1 text-slate-700 hover:bg-slate-100"
                              >
                                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <input
                                type="number"
                                aria-label={`Quantity of ${item.productName}`}
                                min="1"
                                max={item.availableStock}
                                value={item.quantity}
                                onChange={(e) => updateCartQty(item.itemId, Number(e.target.value) || 1)}
                                className="w-11 border-x border-slate-200 py-1 text-center font-mono text-sm font-bold text-slate-900"
                              />
                              <button
                                type="button"
                                aria-label={`Increase quantity of ${item.productName}`}
                                onClick={() => updateCartQty(item.itemId, item.quantity + 1)}
                                className="px-2 py-1 text-slate-700 hover:bg-slate-100"
                              >
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                            <span className="text-[11px] font-medium text-slate-500">
                              {item.availableStock - item.quantity} left in stock
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-base font-bold text-teal-800">
                          ₹{(item.netUnitPrice * item.quantity).toFixed(2)}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.itemId)}
                            aria-label={`Remove ${item.productName} from bill`}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Right 4 Columns: Checkout Summary & Recent Bills */}
      <aside className="space-y-4 lg:col-span-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Receipt className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <span>Bill Summary</span>
          </h2>

          <div className="mt-4 space-y-3">
            <div>
              <label htmlFor="pos-customer-name" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Patient / Customer Name (Optional)
              </label>
              <input
                id="pos-customer-name"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Walk-in Customer"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Payment Mode
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {(['Cash', 'UPI', 'Card'] as PaymentMethod[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={paymentMethod === mode}
                    onClick={() => setPaymentMethod(mode)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                      paymentMethod === mode
                        ? 'border-teal-700 bg-teal-50 text-teal-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{mode}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5 space-y-2 border-t border-slate-200 pt-4 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Total MRP</span>
              <span className="font-mono font-medium">{formatCurrency(subtotalMrp)}</span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>Discount Savings</span>
              <span className="font-mono font-medium">-{formatCurrency(totalDiscount)}</span>
            </div>
            <div className="flex items-baseline justify-between border-t border-slate-200 pt-3">
              <span className="text-base font-bold text-slate-900">Net Payable</span>
              <span className="font-mono text-3xl font-extrabold tracking-tight text-teal-800">
                {formatCurrency(grandTotal)}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={cart.length === 0}
            onClick={handleCompleteBill}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3.5 text-base font-bold text-white shadow-sm transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
          >
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            <span>Complete Bill &amp; Print (Ctrl+Enter)</span>
          </button>
        </section>

        {/* Recent Sales History */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">Recent Bills ({salesHistory.length})</h2>
            {salesHistory.length > 0 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const stamp = new Date().toISOString().slice(0, 10);
                    triggerFileDownload(
                      `medpos-total-billing-${stamp}.csv`,
                      exportBillingToCsv(salesHistory),
                      'text/csv;charset=utf-8'
                    );
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadTotalBillingPdf(salesHistory)}
                  className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2 py-1 text-[11px] font-bold text-teal-800 hover:bg-teal-100"
                >
                  <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>PDF</span>
                </button>
              </div>
            )}
          </div>
          {salesHistory.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">Completed bills will appear here for instant reprinting.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {salesHistory.slice(0, 5).map((tx) => (
                <li
                  key={tx.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-mono font-bold text-slate-800">{tx.billNumber}</div>
                    <div className="truncate text-slate-500">
                      {tx.customerName} · {tx.itemCount} items · {formatDateTime(tx.timestamp)}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono font-bold text-teal-800">{formatCurrency(tx.grandTotal)}</span>
                    <button
                      type="button"
                      onClick={() => onShowReceipt(tx)}
                      aria-label={`Print receipt ${tx.billNumber}`}
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-teal-50 hover:text-teal-800"
                    >
                      <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>
    </div>
  );
}
