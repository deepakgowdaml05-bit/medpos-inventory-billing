import { Activity, ClipboardList, Package, ShoppingCart, Volume2, VolumeX } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import type { AppTab } from '../types/inventory';
import { getExpiryState } from '../utils/format';

export function Header() {
  const { activeTab, setActiveTab, inventory, cart, soundEnabled, setSoundEnabled } = useShop();

  const alertCount = inventory.filter((item) => {
    const exp = getExpiryState(item.expiryDate);
    const low = item.status === 'matched' && item.stock > 0 && item.stock <= item.minStockThreshold;
    return exp === 'expired' || exp === 'expiring_soon' || low;
  }).length;

  const cartUnits = cart.reduce((sum, c) => sum + c.quantity, 0);

  const tabs: { id: AppTab; label: string; icon: typeof ShoppingCart; badge?: number }[] = [
    { id: 'pos', label: 'POS Billing Counter', icon: ShoppingCart, badge: cartUnits > 0 ? cartUnits : undefined },
    { id: 'inventory', label: 'Inventory & Stock', icon: Package },
    { id: 'dashboard', label: 'Dashboard & Logs', icon: ClipboardList, badge: alertCount > 0 ? alertCount : undefined },
  ];

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white shadow-xs">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold tracking-tight text-slate-900">MedPOS</span>
              <span className="rounded-md bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-800 ring-1 ring-teal-200">
                Pharmacy Counter
              </span>
            </div>
            <p className="text-xs text-slate-500">GS1 Barcode Billing &amp; Stock Traceability</p>
          </div>
        </div>

        <nav aria-label="Primary" className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-white hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-xs font-bold leading-none ${
                      isActive ? 'bg-white text-teal-800' : 'bg-teal-100 text-teal-800'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-1.5 text-xs text-slate-500 lg:flex">
            <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
              F2
            </kbd>
            <span>Focus Scanner</span>
            <span className="text-slate-300">|</span>
            <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
              Ctrl+Enter
            </kbd>
            <span>Checkout</span>
          </div>

          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? 'Mute scanner beep sound' : 'Enable scanner beep sound'}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-teal-700" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4 text-slate-400" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{soundEnabled ? 'Sound On' : 'Muted'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
