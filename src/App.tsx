import { useState } from 'react';
import { DashboardView } from './components/DashboardView';
import { Header } from './components/Header';
import { InventoryView } from './components/InventoryView';
import { PosBillingView } from './components/PosBillingView';
import { QuickAddModal } from './components/QuickAddModal';
import { ReceiptModal } from './components/ReceiptModal';
import { ShopProvider, useShop } from './context/ShopContext';
import type { SaleTransaction } from './types/inventory';

function ToastBanner() {
  const { toast } = useShop();
  if (!toast) return null;

  const toneClasses = {
    success: 'border-emerald-300 bg-emerald-50 text-emerald-950',
    warning: 'border-amber-300 bg-amber-50 text-amber-950',
    error: 'border-rose-300 bg-rose-50 text-rose-950',
    info: 'border-teal-300 bg-teal-50 text-teal-950',
  }[toast.tone];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`no-print fixed bottom-5 right-5 z-40 rounded-xl border px-4 py-3 text-sm font-semibold shadow-lg ${toneClasses}`}
    >
      {toast.message}
    </div>
  );
}

function AppShell() {
  const { activeTab, isHydrated } = useShop();
  const [receiptTx, setReceiptTx] = useState<SaleTransaction | null>(null);

  if (!isHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600">
        <p className="text-sm font-semibold">Loading MedPOS inventory...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {activeTab === 'pos' && <PosBillingView onShowReceipt={setReceiptTx} />}
        {activeTab === 'inventory' && <InventoryView />}
        {activeTab === 'dashboard' && <DashboardView />}
      </main>
      <QuickAddModal />
      <ReceiptModal transaction={receiptTx} onClose={() => setReceiptTx(null)} />
      <ToastBanner />
    </div>
  );
}

export default function App() {
  return (
    <ShopProvider>
      <AppShell />
    </ShopProvider>
  );
}
