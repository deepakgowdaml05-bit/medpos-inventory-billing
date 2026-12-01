import { useEffect, useRef } from 'react';
import { FileDown, Printer, X } from 'lucide-react';
import type { SaleTransaction } from '../types/inventory';
import { formatCurrency, formatDateShort, formatDateTime } from '../utils/format';
import { downloadSingleBillPdf } from '../utils/pdfExport';

interface ReceiptModalProps {
  transaction: SaleTransaction | null;
  onClose: () => void;
}

export function ReceiptModal({ transaction, onClose }: ReceiptModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (transaction) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
      dialog.returnValue = '';
    }
  }, [transaction]);

  const handleClose = () => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = '';
    }
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="receipt-title"
      onClose={handleClose}
      className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl"
    >
      {transaction && (
        <div className="flex flex-col">
          <div className="no-print flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
            <h1 id="receipt-title" className="text-base font-bold text-slate-900">
              Tax Invoice / Bill Receipt
            </h1>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close receipt"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div id="printable-receipt" className="p-6 text-sm text-slate-900">
            <div className="border-b border-dashed border-slate-300 pb-3 text-center">
              <p className="text-lg font-extrabold tracking-tight text-slate-900">MEDPOS PHARMACY</p>
              <p className="text-xs text-slate-600">Retail Chemist &amp; Druggist · Local Counter POS</p>
              <p className="mt-1 font-mono text-xs text-slate-700">
                Bill: <strong>{transaction.billNumber}</strong>
              </p>
              <p className="text-xs text-slate-500">{formatDateTime(transaction.timestamp)}</p>
            </div>

            <div className="mt-3 flex items-center justify-between border-b border-dashed border-slate-300 pb-2 text-xs">
              <span>
                Customer: <strong>{transaction.customerName}</strong>
              </span>
              <span>
                Paid via: <strong>{transaction.paymentMethod}</strong>
              </span>
            </div>

            <table className="mt-3 w-full border-collapse text-xs">
              <caption className="sr-only">Receipt line items</caption>
              <thead>
                <tr className="border-b border-slate-300 text-left text-slate-600">
                  <th scope="col" className="py-1.5 font-semibold">
                    Item
                  </th>
                  <th scope="col" className="py-1.5 text-center font-semibold">
                    Qty
                  </th>
                  <th scope="col" className="py-1.5 text-right font-semibold">
                    Rate
                  </th>
                  <th scope="col" className="py-1.5 text-right font-semibold">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transaction.items.map((item) => (
                  <tr key={item.itemId}>
                    <td className="py-1.5 pr-2">
                      <div className="font-semibold text-slate-900">{item.productName}</div>
                      <div className="text-[11px] text-slate-500">
                        {item.batchNumber !== '—' ? `B: ${item.batchNumber}` : 'No Batch'}
                        {item.expiryDate ? ` · Exp: ${formatDateShort(item.expiryDate)}` : ''}
                      </div>
                    </td>
                    <td className="py-1.5 text-center font-mono">{item.quantity}</td>
                    <td className="py-1.5 text-right font-mono">
                      {item.netUnitPrice.toFixed(2)}
                      {item.discountPercent > 0 && (
                        <div className="text-[10px] text-slate-400 line-through">{item.mrp.toFixed(2)}</div>
                      )}
                    </td>
                    <td className="py-1.5 text-right font-mono font-semibold">
                      {(item.netUnitPrice * item.quantity).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-3 space-y-1 border-t border-dashed border-slate-300 pt-3 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal (MRP)</span>
                <span className="font-mono">{formatCurrency(transaction.subtotalMrp)}</span>
              </div>
              {transaction.totalDiscount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Total Savings / Discount</span>
                  <span className="font-mono">-{formatCurrency(transaction.totalDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-slate-900">
                <span>Grand Total ({transaction.itemCount} items)</span>
                <span className="font-mono">{formatCurrency(transaction.grandTotal)}</span>
              </div>
            </div>

            <p className="mt-4 border-t border-dashed border-slate-300 pt-3 text-center text-[11px] text-slate-500">
              Thank you for visiting! Get well soon.
            </p>
          </div>

          <div className="no-print flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Done
            </button>
            <button
              type="button"
              onClick={() => downloadSingleBillPdf(transaction)}
              className="inline-flex items-center gap-2 rounded-lg border border-teal-300 bg-teal-50 px-4 py-2 text-sm font-semibold text-teal-900 hover:bg-teal-100"
            >
              <FileDown className="h-4 w-4" aria-hidden="true" />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              autoFocus
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Print Receipt</span>
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
