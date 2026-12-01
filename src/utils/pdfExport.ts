import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { SaleTransaction } from '../types/inventory';

function pdfMoney(amount: number): string {
  return `Rs. ${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateTimePdf(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDatePdf(dateStr: string): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function downloadSingleBillPdf(tx: SaleTransaction): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Header banner
  doc.setFillColor(15, 118, 110); // Teal-700
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('MEDPOS PHARMACY', 14, 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Retail Chemist & Druggist · Tax Invoice / Customer Receipt', 14, 20);

  // Bill metadata
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(`Bill / Transaction No: ${tx.billNumber}`, 14, 38);
  doc.setFont('helvetica', 'normal');
  doc.text(`Date & Time: ${formatDateTimePdf(tx.timestamp)}`, 14, 44);
  doc.text(`Customer / User Name: ${tx.customerName}`, 14, 50);
  doc.text(`Payment Method: ${tx.paymentMethod}`, 140, 38);
  doc.text(`Total Units: ${tx.itemCount}`, 140, 44);

  autoTable(doc, {
    startY: 58,
    head: [['#', 'Item Bought', 'Batch / Expiry', 'Qty', 'MRP', 'Disc %', 'Net Rate', 'Amount']],
    body: tx.items.map((item, index) => [
      String(index + 1),
      `${item.productName}\n${item.code}`,
      `${item.batchNumber || '-'}\nExp: ${formatDatePdf(item.expiryDate)}`,
      String(item.quantity),
      pdfMoney(item.mrp),
      `${item.discountPercent}%`,
      pdfMoney(item.netUnitPrice),
      pdfMoney(item.netUnitPrice * item.quantity),
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5, valign: 'middle' },
    headStyles: { fillColor: [15, 118, 110], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      3: { halign: 'center', cellWidth: 12 },
      4: { halign: 'right', cellWidth: 22 },
      5: { halign: 'center', cellWidth: 15 },
      6: { halign: 'right', cellWidth: 22 },
      7: { halign: 'right', cellWidth: 24, fontStyle: 'bold' },
    },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;
  const summaryY = finalY + 10;

  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(120, summaryY, 76, 28, 2, 2, 'FD');

  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Subtotal (MRP):', 124, summaryY + 7);
  doc.text(pdfMoney(tx.subtotalMrp), 192, summaryY + 7, { align: 'right' });

  doc.text('Discount Savings:', 124, summaryY + 14);
  doc.text(`-${pdfMoney(tx.totalDiscount)}`, 192, summaryY + 14, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 118, 110);
  doc.text('Grand Total:', 124, summaryY + 23);
  doc.text(pdfMoney(tx.grandTotal), 192, summaryY + 23, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Thank you for shopping with MedPOS Pharmacy.', 14, summaryY + 38);

  doc.save(`medpos-bill-${tx.billNumber}.pdf`);
}

export function downloadTotalBillingPdf(sales: SaleTransaction[]): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const generatedAt = formatDateTimePdf(new Date().toISOString());

  const totalBills = sales.length;
  const totalUnits = sales.reduce((sum, tx) => sum + tx.itemCount, 0);
  const totalMrp = sales.reduce((sum, tx) => sum + tx.subtotalMrp, 0);
  const totalDiscount = sales.reduce((sum, tx) => sum + tx.totalDiscount, 0);
  const totalRevenue = sales.reduce((sum, tx) => sum + tx.grandTotal, 0);

  // Header banner
  doc.setFillColor(15, 118, 110);
  doc.rect(0, 0, 297, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('MEDPOS PHARMACY — TOTAL BILLING & TRANSACTION STATEMENT', 14, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Generated: ${generatedAt}`, 14, 18);

  // Summary Strip
  doc.setTextColor(15, 23, 42);
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(14, 29, 269, 16, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`Total Bills: ${totalBills}`, 20, 39);
  doc.text(`Total Units Sold: ${totalUnits}`, 62, 39);
  doc.text(`Total MRP: ${pdfMoney(totalMrp)}`, 112, 39);
  doc.text(`Total Discount: ${pdfMoney(totalDiscount)}`, 170, 39);
  doc.setTextColor(15, 118, 110);
  doc.text(`Net Revenue: ${pdfMoney(totalRevenue)}`, 230, 39);

  // Section 1: Itemized Transaction Details
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('1. Itemized Billing Details (All Transactions)', 14, 54);

  const itemRows: string[][] = [];
  for (const tx of sales) {
    const dt = formatDateTimePdf(tx.timestamp);
    for (const item of tx.items) {
      itemRows.push([
        dt,
        `${tx.billNumber}\n(${tx.paymentMethod})`,
        tx.customerName,
        `${item.productName}\nCode: ${item.code}`,
        `${item.batchNumber || '-'}\nExp: ${formatDatePdf(item.expiryDate)}`,
        String(item.quantity),
        pdfMoney(item.mrp),
        `${item.discountPercent}%`,
        pdfMoney(item.netUnitPrice),
        pdfMoney(item.netUnitPrice * item.quantity),
      ]);
    }
  }

  autoTable(doc, {
    startY: 57,
    head: [
      [
        'Date & Time',
        'Bill / Payment',
        'Customer / User',
        'Item Bought',
        'Batch / Expiry',
        'Qty',
        'MRP',
        'Disc',
        'Net Rate',
        'Line Total',
      ],
    ],
    body: itemRows,
    styles: { fontSize: 8, cellPadding: 2, valign: 'middle' },
    headStyles: { fillColor: [15, 118, 110], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 32 },
      1: { cellWidth: 28 },
      2: { cellWidth: 28 },
      3: { cellWidth: 52 },
      4: { cellWidth: 28 },
      5: { halign: 'center', cellWidth: 11 },
      6: { halign: 'right', cellWidth: 21 },
      7: { halign: 'center', cellWidth: 12 },
      8: { halign: 'right', cellWidth: 21 },
      9: { halign: 'right', cellWidth: 24, fontStyle: 'bold' },
    },
  });

  // Section 2: Bill-by-Bill Summary
  const afterItemsY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;
  let summaryStartY = afterItemsY + 12;
  if (summaryStartY > 175) {
    doc.addPage();
    summaryStartY = 18;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('2. Bill-by-Bill Transaction Summary', 14, summaryStartY);

  autoTable(doc, {
    startY: summaryStartY + 3,
    head: [['Date & Time', 'Bill / Transaction No', 'Customer / User', 'Payment', 'Units', 'MRP Total', 'Discount', 'Grand Total']],
    body: sales.map((tx) => [
      formatDateTimePdf(tx.timestamp),
      tx.billNumber,
      tx.customerName,
      tx.paymentMethod,
      String(tx.itemCount),
      pdfMoney(tx.subtotalMrp),
      pdfMoney(tx.totalDiscount),
      pdfMoney(tx.grandTotal),
    ]),
    foot: [
      [
        'TOTAL',
        `${totalBills} Bills`,
        '',
        '',
        String(totalUnits),
        pdfMoney(totalMrp),
        pdfMoney(totalDiscount),
        pdfMoney(totalRevenue),
      ],
    ],
    styles: { fontSize: 8.5, cellPadding: 2.2 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontStyle: 'bold' },
    footStyles: { fillColor: [240, 253, 250], textColor: [15, 118, 110], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      4: { halign: 'center' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right', fontStyle: 'bold' },
    },
  });

  const stamp = new Date().toISOString().slice(0, 10);
  doc.save(`medpos-total-billing-${stamp}.pdf`);
}
