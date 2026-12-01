# MedPOS — Medical Shop Inventory & POS Billing

Clean, fast Medical Shop Inventory & Point-of-Sale Billing web application built with React, TypeScript, Vite, and Tailwind CSS.

## Features
- **GS1 & Barcode Normalization:** Supports EAN-13, GTIN-14, Composite QR text, and GS1 Digital Link URLs (`/01/<GTIN>/10/<BATCH>/21/<SERIAL>?17=<YYMMDD>`).
- **POS Billing Counter:** Auto-focused scanner input (`F2`), live medicine search, instant scan-to-cart, inline registration modal for unmatched codes, printable receipts, and single-bill/total-billing PDF & CSV downloads.
- **Inventory & Stock Traceability:** Batch & expiry status badges (`Expired`, `Expiring < 60d`, `Valid`), MRP/cost/margin tracking, and dedicated Stock Inward / Restock form.
- **Dashboard & Audit Logs:** Summary KPIs, full stock movement trace log (`SALE`, `INWARD`, `REGISTERED`, `ADJUSTMENT`, `IMPORT`), local IndexedDB/localStorage persistence, and JSON/CSV/PDF exports.

## Local Development
```bash
npm install
npm run dev
```

## Run Tests & Build
```bash
npm test
npm run build
```

## Upload to GitHub & Deploy
```bash
git init
git add .
git commit -m "Initial commit: MedPOS Inventory & Billing app"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```
- **GitHub Pages:** Enable **Settings → Pages → Source: GitHub Actions**; the included workflow deploys `dist/` automatically on push to `main`.
- **Vercel / Netlify / Cloudflare Pages:** Connect your repository with build command `npm run build` and output directory `dist`.
