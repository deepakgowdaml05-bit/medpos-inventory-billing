# MedPOS — Medical Shop Inventory & POS Billing Web Application

A fast, keyboard-first **Medical Shop Inventory & Point-of-Sale (POS) Billing** web application built with **React**, **TypeScript**, **Vite**, and **Tailwind CSS**. Designed for retail pharmacy counters with instant barcode/QR scanning, GS1 Digital Link parsing, batch & expiry tracking, automated stock deduction, full audit traceability, and **PDF / CSV / JSON** exports.

---

## Key Features

### 1. POS Billing Counter (Main Screen)
- **Auto-Focused Barcode Scanner (`F2`):** Always ready for USB/Bluetooth handheld scanners (`Enter` to scan) as well as live medicine name or partial code search.
- **GS1 Digital Link & Multi-Format Barcode Normalization:**
  - Automatically matches **EAN-13**, **GTIN-14** (including zero-padded 14-digit ↔ 13-digit equivalence), **Composite QR strings**, and **GS1 Digital Link URLs** (e.g., `.../01/<GTIN>/10/<BATCH>/21/<SERIAL>?17=<YYMMDD>`), extracting core GTIN, Batch Number, and Expiry Date (`YYMMDD` → `YYYY-MM-DD`).
- **Instant Scan-to-Cart:** Increments quantity on repeat scans, shows MRP, editable Discount %, Net Unit Rate, Batch/Expiry badges, and remaining stock with Web Audio beep confirmation.
- **Unknown / Unmatched Quick-Add Modal:** Accessible native `<dialog>` popup when scanning an `unmatched` or zero-stock barcode to enter Medicine Name, Batch, Expiry Date, MRP, Cost Price, Discount %, and Opening Stock, then add straight to the active bill.
- **Checkout, Receipt Printing & PDF Export:** Completes the sale (`Ctrl+Enter`), deducts sold quantities from inventory, logs `SALE` audit entries, opens a printable thermal/A4 receipt, and lets you download a **Single Bill PDF** or **Total Billing PDF / CSV**.

### 2. Inventory & Stock Traceability
- **Searchable, Filterable & Sortable Table:** Filter by `All`, `In Stock`, `Matched`, `Unmatched`, `Low Stock`, `Expiring <60d`, or `Expired`, and sort by Name, Expiry, MRP, or Stock.
- **One-Click Inline Registration:** Register `unmatched` items directly from any table row.
- **Color-Coded Expiry & Margin Tracking:** Automatic status badges (*Expired*, *Expiring in Xd*, *Valid*), plus Cost Price, MRP, Discount %, and Profit Margin %.
- **Stock Inward / Restock Form:** Dedicated supplier restocking form that looks up scanned barcodes, increments stock, updates batch/expiry/pricing, and records `INWARD` audit logs.

### 3. Dashboard, Audit Logs & Exports
- **Real-Time Summary Cards:** Total SKUs (Matched vs. Unmatched), Total Stock Units, Low-Stock Alerts, Expiring/Expired Alerts, and Today's Sales Revenue.
- **Activity & Stock Movement Trace Log:** Filterable timeline of every `SALE`, `INWARD`, `REGISTERED`, `ADJUSTMENT`, and `IMPORT` action with before/after stock quantities and timestamps.
- **Local Persistence & Backups:** Saves automatically in **IndexedDB** (with `localStorage` fallback). Export or import:
  - **Total Billing PDF** (itemized transactions with date/time, bill number, payment method, customer/user name, items bought, batch/expiry, pricing, and bill-by-bill summary)
  - **Total Billing CSV**
  - **Inventory CSV** & **Audit Log CSV**
  - **Full Backup JSON** & **`web_app_dataset.json` Import** (Merge or Replace mode)

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `F2` | Focus & select the POS barcode scanner input |
| `Enter` | Scan barcode or add highlighted medicine to cart |
| `↑` / `↓` | Navigate live search suggestions |
| `Ctrl + Enter` | Complete active bill & open printable receipt |
| `Esc` | Clear search input or close active modal |

---

## Pre-Loaded Dataset (`web_app_dataset.json`)

The app pre-loads 254 unique barcode records extracted from `medical.xlsx` (`src/data/web_app_dataset.json`) using the schema:

```json
{
  "id": 1,
  "source_row": 2,
  "code": "8906017290064",
  "type": "EAN-13",
  "gs1_prefix": "890",
  "product_name": null,
  "status": "unmatched"
}
```

You can also import custom `web_app_dataset.json`, backup JSON, or CSV files from the **Dashboard & Logs** tab.

---

## Project Structure

```text
├── .github/workflows/deploy-pages.yml   # GitHub Pages CI/CD build & deploy workflow
├── index.html                           # App entry HTML
├── medical.xlsx                         # Source barcode dataset workbook
├── package.json
├── vite.config.ts                       # Vite + Tailwind v4 config (base: './')
└── src/
    ├── App.tsx                          # Root shell, tab views, modals, toast notifications
    ├── index.css                        # Tailwind v4 styles, dialog scroll containment & print CSS
    ├── main.tsx
    ├── components/
    │   ├── Header.tsx                   # 3-tab navigation, shortcut hints, sound toggle
    │   ├── PosBillingView.tsx           # POS scanner, active cart, checkout & recent bills
    │   ├── QuickAddModal.tsx            # Inline registration modal for unmatched/new barcodes
    │   ├── ReceiptModal.tsx             # Printable receipt & single-bill PDF download
    │   ├── InventoryView.tsx            # Inventory table, filters, inline edit & Stock Inward form
    │   └── DashboardView.tsx            # KPI cards, audit trace log & JSON/CSV/PDF controls
    ├── context/
    │   └── ShopContext.tsx              # Centralized inventory, cart, sales & audit state
    ├── data/
    │   ├── web_app_dataset.json         # Pre-loaded 254-item dataset
    │   └── seedDefaults.ts              # Initial stock, batch, expiry & pricing presets
    ├── types/
    │   └── inventory.ts                 # TypeScript interfaces
    └── utils/
        ├── barcode.ts                   # GS1 Digital Link & barcode normalizer/matcher
        ├── format.ts                    # Currency, date, expiry & margin calculations
        ├── pdfExport.ts                 # Single-bill & Total Billing PDF generators (jsPDF)
        ├── sound.ts                     # Web Audio scanner confirmation tones
        └── storage.ts                   # IndexedDB/localStorage persistence & JSON/CSV helpers
```

---

## Local Development

### Prerequisites
- **Node.js 20+** and **npm**

### Install & Run
```bash
npm install
npm run dev
```
Open `http://localhost:5173/` in your browser.

### Run Tests & Production Build
```bash
npm test
npm run build
```

---

## Deployment Guide

### GitHub Pages (Important Setup Step)
This project uses Vite (`npm run build` outputs compiled assets to `dist/`). If GitHub Pages is set to deploy from the raw `main` branch, browsers will receive uncompiled TypeScript (`src/main.tsx`) and show a **blank white page**.

To deploy properly with GitHub Pages:
1. Push your code to the `main` branch.
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment → Source**, change **Deploy from a branch** to **GitHub Actions**.
4. Re-run the **Deploy MedPOS to GitHub Pages** workflow under the **Actions** tab (or push a commit to `main`).

> **Note for Private Repositories:** GitHub Pages on private repositories requires a GitHub Pro/Team/Enterprise plan. For free hosting of a **private** repository, use **Vercel**, **Cloudflare Pages**, or **Netlify**.

### Vercel / Cloudflare Pages / Netlify (Recommended for Private Repos)
Connect your GitHub repository with:
- **Framework Preset:** Vite
- **Build Command:** `npm run build`
- **Output Directory:** `dist`

---

## Data Storage & Privacy Note
All inventory items, transactions, and audit logs are stored locally in the browser via **IndexedDB** (with `localStorage` fallback). Use **Dashboard & Logs → Export Backup (JSON)** or **Total Billing PDF / CSV** regularly to keep offline backups of your shop records.
