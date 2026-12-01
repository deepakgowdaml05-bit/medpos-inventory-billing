import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CalendarClock,
  Download,
  FileDown,
  FileSpreadsheet,
  History,
  IndianRupee,
  PackageCheck,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import type { AuditAction } from '../types/inventory';
import { formatCurrency, formatDateTime, getExpiryState, isSameLocalDay } from '../utils/format';
import { downloadTotalBillingPdf } from '../utils/pdfExport';
import {
  exportAuditLogsToCsv,
  exportBillingToCsv,
  exportInventoryToCsv,
  triggerFileDownload,
} from '../utils/storage';

const ACTION_BADGES: Record<AuditAction, string> = {
  SALE: 'bg-emerald-100 text-emerald-800',
  INWARD: 'bg-teal-100 text-teal-800',
  REGISTERED: 'bg-indigo-100 text-indigo-800',
  ADJUSTMENT: 'bg-amber-100 text-amber-800',
  IMPORT: 'bg-slate-200 text-slate-800',
};

export function DashboardView() {
  const {
    inventory,
    auditLogs,
    salesHistory,
    soundEnabled,
    importDataFile,
    resetDemoDataset,
    showToast,
    setActiveTab,
  } = useShop();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [logActionFilter, setLogActionFilter] = useState<'ALL' | AuditAction>('ALL');
  const [logSearch, setLogSearch] = useState('');
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');

  const summary = useMemo(() => {
    const totalSkus = inventory.length;
    const matchedSkus = inventory.filter((it) => it.status === 'matched' && it.product_name).length;
    const totalUnits = inventory.reduce((sum, it) => sum + it.stock, 0);
    const lowStockCount = inventory.filter(
      (it) => it.status === 'matched' && it.stock > 0 && it.stock <= it.minStockThreshold
    ).length;
    const expiringSoonCount = inventory.filter((it) => {
      const state = getExpiryState(it.expiryDate);
      return state === 'expiring_soon' || state === 'expired';
    }).length;
    const todaySales = salesHistory.filter((tx) => isSameLocalDay(tx.timestamp));
    const todayRevenue = todaySales.reduce((sum, tx) => sum + tx.grandTotal, 0);
    const todayBills = todaySales.length;

    return {
      totalSkus,
      matchedSkus,
      totalUnits,
      lowStockCount,
      expiringSoonCount,
      todayRevenue,
      todayBills,
    };
  }, [inventory, salesHistory]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return auditLogs.filter((entry) => {
      if (logActionFilter !== 'ALL' && entry.action !== logActionFilter) return false;
      if (!q) return true;
      return (
        entry.productName.toLowerCase().includes(q) ||
        entry.code.toLowerCase().includes(q) ||
        entry.note.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, logActionFilter, logSearch]);

  const handleExportJsonBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      inventory,
      auditLogs,
      salesHistory,
      soundEnabled,
    };
    const stamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(`medpos-backup-${stamp}.json`, JSON.stringify(payload, null, 2), 'application/json');
    showToast('success', 'Full JSON backup exported.');
  };

  const handleExportInventoryCsv = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(`medpos-inventory-${stamp}.csv`, exportInventoryToCsv(inventory), 'text/csv;charset=utf-8');
    showToast('success', 'Inventory CSV exported.');
  };

  const handleExportLogsCsv = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(`medpos-audit-logs-${stamp}.csv`, exportAuditLogsToCsv(auditLogs), 'text/csv;charset=utf-8');
    showToast('success', 'Audit logs CSV exported.');
  };

  const handleExportBillingCsv = () => {
    if (salesHistory.length === 0) {
      showToast('warning', 'No completed bills yet to export.');
      return;
    }
    const stamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(`medpos-total-billing-${stamp}.csv`, exportBillingToCsv(salesHistory), 'text/csv;charset=utf-8');
    showToast('success', 'Total billing CSV exported.');
  };

  const handleExportBillingPdf = () => {
    if (salesHistory.length === 0) {
      showToast('warning', 'No completed bills yet to generate PDF.');
      return;
    }
    downloadTotalBillingPdf(salesHistory);
    showToast('success', 'Total billing PDF downloaded.');
  };

  const handleImportChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      importDataFile(file.name, text, importMode);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to import dataset.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Dashboard &amp; Audit Traceability</h1>
          <p className="text-sm text-slate-500">
            Real-time shop health metrics, complete stock movement trace log, and JSON/CSV backup controls.
          </p>
        </div>
      </div>

      {/* Top 5 Summary Cards */}
      <section aria-label="Shop summary metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Total SKUs</span>
            <Archive className="h-4 w-4 text-teal-700" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-slate-900">{summary.totalSkus}</div>
          <p className="mt-1 text-xs text-slate-500">{summary.matchedSkus} matched · {summary.totalSkus - summary.matchedSkus} unmatched</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Total Stock Units</span>
            <PackageCheck className="h-4 w-4 text-teal-700" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-slate-900">
            {summary.totalUnits.toLocaleString('en-IN')}
          </div>
          <p className="mt-1 text-xs text-slate-500">Active units across shelves</p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('inventory')}
          className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 text-left shadow-xs transition-colors hover:bg-amber-50"
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-amber-800">
            <span>Low-Stock Alerts</span>
            <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-amber-900">{summary.lowStockCount}</div>
          <p className="mt-1 text-xs text-amber-800">Items at or below threshold</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('inventory')}
          className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4 text-left shadow-xs transition-colors hover:bg-rose-50"
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-rose-800">
            <span>Expiring / Expired</span>
            <CalendarClock className="h-4 w-4 text-rose-700" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-rose-900">{summary.expiringSoonCount}</div>
          <p className="mt-1 text-xs text-rose-800">Within 60 days or expired</p>
        </button>

        <div className="rounded-2xl border border-teal-200 bg-teal-700 p-4 text-white shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-teal-100">
            <span>Today&apos;s Revenue</span>
            <IndianRupee className="h-4 w-4 text-teal-100" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold">{formatCurrency(summary.todayRevenue)}</div>
          <p className="mt-1 text-xs text-teal-100">
            {summary.todayBills} {summary.todayBills === 1 ? 'bill' : 'bills'} completed today
          </p>
        </div>
      </section>

      {/* Data Backup & Import Controls */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Local Backup, Dataset Import &amp; Export</h2>
            <p className="text-xs text-slate-500">
              All data persists locally in IndexedDB/localStorage. Export regular JSON/CSV backups or import{' '}
              <code className="font-mono text-slate-700">web_app_dataset.json</code>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportJsonBackup}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-800"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Export Backup (JSON)</span>
            </button>
            <button
              type="button"
              onClick={handleExportInventoryCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <span>Inventory CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportLogsCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-slate-600" aria-hidden="true" />
              <span>Audit Log CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportBillingCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              <span>Total Billing CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportBillingPdf}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300 bg-teal-50 px-3.5 py-2 text-xs font-bold text-teal-900 hover:bg-teal-100"
            >
              <FileDown className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <span>Total Billing PDF</span>
            </button>

            <div className="flex items-center gap-1 rounded-xl border border-slate-300 bg-slate-50 p-1">
              <select
                aria-label="Import merge mode"
                value={importMode}
                onChange={(e) => setImportMode(e.target.value as 'merge' | 'replace')}
                className="rounded-lg bg-transparent px-2 py-1 text-xs font-semibold text-slate-700"
              >
                <option value="merge">Merge Import</option>
                <option value="replace">Replace All</option>
              </select>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-900"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Import JSON / CSV</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.csv"
                onChange={handleImportChange}
                className="sr-only"
              />
            </div>

            <button
              type="button"
              onClick={resetDemoDataset}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 hover:bg-rose-100"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Seed</span>
            </button>
          </div>
        </div>
      </section>

      {/* Activity & Stock Movement Trace Log */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">
              Activity &amp; Stock Movement Trace Log ({filteredLogs.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              aria-label="Filter audit logs"
              value={logSearch}
              onChange={(e) => setLogSearch(e.target.value)}
              placeholder="Search item, barcode, or note..."
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            {(['ALL', 'SALE', 'INWARD', 'REGISTERED', 'ADJUSTMENT', 'IMPORT'] as const).map((act) => (
              <button
                key={act}
                type="button"
                onClick={() => setLogActionFilter(act)}
                aria-pressed={logActionFilter === act}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  logActionFilter === act
                    ? 'bg-teal-700 text-white'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                }`}
              >
                {act}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Stock movement and activity trace log</caption>
            <thead className="border-b border-slate-200 bg-slate-50/70 text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Timestamp
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Action
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Product &amp; Barcode
                </th>
                <th scope="col" className="px-4 py-3 text-center font-semibold">
                  Qty Change
                </th>
                <th scope="col" className="px-4 py-3 text-center font-semibold">
                  Stock Trace
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Batch / Note
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredLogs.slice(0, 150).map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-slate-600">
                    {formatDateTime(entry.timestamp)}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className={`rounded-md px-2 py-0.5 font-bold ${ACTION_BADGES[entry.action]}`}>
                      {entry.action}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="font-semibold text-slate-900">{entry.productName}</div>
                    <div className="max-w-[220px] truncate font-mono text-[11px] text-slate-500" title={entry.code}>
                      {entry.code}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-center font-mono font-extrabold">
                    <span
                      className={
                        entry.deltaQty > 0
                          ? 'text-emerald-700'
                          : entry.deltaQty < 0
                            ? 'text-rose-700'
                            : 'text-slate-500'
                      }
                    >
                      {entry.deltaQty > 0 ? `+${entry.deltaQty}` : entry.deltaQty}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-center font-mono text-slate-700">
                    {entry.previousStock} &rarr; <strong>{entry.newStock}</strong>
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">
                    {entry.batchNumber && (
                      <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                        B:{entry.batchNumber}
                      </span>
                    )}
                    <span>{entry.note}</span>
                  </td>
                </tr>
              ))}
              {filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm text-slate-500">
                    No activity logs match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
