import type { Invoice } from "@/lib/invoices/api";
import type { Order } from "@/lib/orders/api";
import type { Payment } from "@/lib/payments/api";

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function money(value: number): string {
  return currency.format(value);
}

function esc(value: string | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function slipShell(title: string, orgName: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${esc(title)}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: ui-monospace, "Cascadia Mono", "Courier New", monospace;
    font-size: 13px;
    line-height: 1.45;
    color: #111;
    background: #fff;
  }
  .sheet {
    width: 80mm;
    min-height: 297mm;
    margin: 0 auto;
    padding: 10mm 8mm;
  }
  .center { text-align: center; }
  .brand { font-size: 18px; font-weight: 700; letter-spacing: 1px; }
  .title { font-size: 15px; font-weight: 700; margin-top: 2px; }
  .sub { font-size: 11px; color: #555; margin-top: 2px; }
  .dashed { border-top: 1px dashed #333; margin: 10px 0; }
  .solid { border-top: 2px solid #111; margin: 10px 0; }
  .row { display: flex; justify-content: space-between; gap: 8px; }
  .row + .row { margin-top: 2px; }
  .label { color: #555; }
  .muted { color: #555; font-size: 11px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th { text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid #333; padding: 3px 0; }
  th.num, td.num { text-align: right; }
  td { padding: 4px 0; vertical-align: top; }
  .total-line { display: flex; justify-content: space-between; padding: 3px 0; }
  .grand {
    border-top: 2px solid #111;
    margin-top: 6px;
    padding-top: 6px;
    font-weight: 700;
    font-size: 15px;
  }
  .badge { display: inline-block; border: 1px solid #111; padding: 1px 8px; font-size: 11px; margin-top: 6px; }
  .notes { margin-top: 10px; }
  .footer { margin-top: 14px; text-align: center; font-size: 10px; color: #888; }
  @media print {
    body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .sheet { width: 100%; }
  }
</style>
</head>
<body>
<div class="sheet">
  <div class="center">
    <div class="brand">${esc(orgName)}</div>
    <div class="title">${esc(title)}</div>
    <div class="sub">Generated ${formatDate(new Date().toISOString())}</div>
  </div>
  <div class="solid"></div>
  ${body}
  <div class="dashed"></div>
  <div class="footer">Thank you for your business!</div>
</div>
</body>
</html>`;
}

function openPrintWindow(html: string): void {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.position = "fixed";
  frame.style.left = "-10000px";
  frame.style.top = "0";
  frame.style.width = "80mm";
  frame.style.height = "297mm";
  frame.style.border = "0";
  document.body.appendChild(frame);

  const doc = frame.contentDocument;
  if (!doc) {
    frame.remove();
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 1000);
  }, 300);
}

export function printOrderSlip(order: Order, orgName: string): void {
  const body = `
  <div class="row"><span class="label">Order No.</span><span>${esc(order.number)}</span></div>
  <div class="row"><span class="label">Status</span><span>${esc(order.status)}</span></div>
  <div class="row"><span class="label">Placed at</span><span>${formatDate(order.createdAt)}</span></div>
  <div class="dashed"></div>
  <div class="row"><span class="label">Customer</span><span>${esc(order.customer.name)}</span></div>
  ${order.customer.email ? `<div class="row muted"><span></span><span>${esc(order.customer.email)}</span></div>` : ""}
  <div class="dashed"></div>
  <table>
    <thead><tr><th>Item</th><th>Qty</th><th class="num">Price</th><th class="num">Total</th></tr></thead>
    <tbody>
      ${order.items
        .map(
          (item) => `<tr>
            <td>${esc(item.productName)}</td>
            <td>${item.quantity}</td>
            <td class="num">${money(item.unitPrice)}</td>
            <td class="num">${money(item.lineTotal)}</td>
          </tr>`,
        )
        .join("")}
    </tbody>
  </table>
  <div class="dashed"></div>
  <div class="total-line"><span>Subtotal</span><span>${money(order.subtotal)}</span></div>
  ${order.discount > 0 ? `<div class="total-line"><span>Discount</span><span>-${money(order.discount)}</span></div>` : ""}
  ${order.tax > 0 ? `<div class="total-line"><span>Tax</span><span>${money(order.tax)}</span></div>` : ""}
  <div class="total-line grand"><span>TOTAL</span><span>${money(order.total)}</span></div>
  ${order.notes ? `<div class="notes"><div class="label">Notes</div><div>${esc(order.notes)}</div></div>` : ""}
  <div class="row muted" style="margin-top:10px"><span>Prepared by</span><span>${esc(order.createdBy.name)}</span></div>`;
  openPrintWindow(slipShell("ORDER SLIP", orgName, body));
}

export function printInvoiceSlip(invoice: Invoice, orgName: string): void {
  const body = `
  <div class="row"><span class="label">Invoice No.</span><span>${esc(invoice.number)}</span></div>
  <div class="row"><span class="label">Status</span><span>${esc(invoice.status)}</span></div>
  <div class="row"><span class="label">Order</span><span>${esc(invoice.order.number)}</span></div>
  <div class="row"><span class="label">Issued at</span><span>${formatDate(invoice.issuedAt ?? invoice.createdAt)}</span></div>
  ${invoice.dueDate ? `<div class="row"><span class="label">Due date</span><span>${formatDate(invoice.dueDate)}</span></div>` : ""}
  ${invoice.paidAt ? `<div class="row"><span class="label">Paid at</span><span>${formatDate(invoice.paidAt)}</span></div>` : ""}
  <div class="dashed"></div>
  <div class="row"><span class="label">Bill to</span><span>${esc(invoice.customer.name)}</span></div>
  ${invoice.customer.email ? `<div class="row muted"><span></span><span>${esc(invoice.customer.email)}</span></div>` : ""}
  <div class="dashed"></div>
  <table>
    <thead><tr><th>Item</th><th>Qty</th><th class="num">Price</th><th class="num">Total</th></tr></thead>
    <tbody>
      ${invoice.items
        .map(
          (item) => `<tr>
            <td>${esc(item.description)}</td>
            <td>${item.quantity}</td>
            <td class="num">${money(item.unitPrice)}</td>
            <td class="num">${money(item.amount)}</td>
          </tr>`,
        )
        .join("")}
    </tbody>
  </table>
  <div class="dashed"></div>
  <div class="total-line"><span>Subtotal</span><span>${money(invoice.subtotal)}</span></div>
  ${invoice.tax > 0 ? `<div class="total-line"><span>Tax</span><span>${money(invoice.tax)}</span></div>` : ""}
  <div class="total-line grand"><span>TOTAL</span><span>${money(invoice.total)}</span></div>
  ${invoice.payments.length > 0 ? `
    <div class="dashed"></div>
    <div class="muted">Payments received</div>
    ${invoice.payments
      .map(
        (payment) => `<div class="row">
          <span class="muted">${esc(payment.status)}${payment.paidAt ? ` · ${formatDate(payment.paidAt)}` : ""}</span>
          <span>${money(payment.amount)}</span>
        </div>`,
      )
      .join("")}
  ` : ""}`;
  openPrintWindow(slipShell("INVOICE SLIP", orgName, body));
}

export function printPaymentSlip(payment: Payment, orgName: string): void {
  const body = `
  <div class="row"><span class="label">Payment Ref</span><span>${esc(payment.id.slice(0, 8).toUpperCase())}</span></div>
  <div class="row"><span class="label">Invoice</span><span>${esc(payment.invoice.number)}</span></div>
  <div class="row"><span class="label">Status</span><span>${esc(payment.status)}</span></div>
  <div class="row"><span class="label">Recorded at</span><span>${formatDate(payment.createdAt)}</span></div>
  ${payment.paidAt ? `<div class="row"><span class="label">Paid at</span><span>${formatDate(payment.paidAt)}</span></div>` : ""}
  <div class="row"><span class="label">Provider</span><span>${esc(payment.provider ?? "Manual")}</span></div>
  ${payment.providerRef ? `<div class="row"><span class="label">Provider ref</span><span>${esc(payment.providerRef)}</span></div>` : ""}
  <div class="solid"></div>
  <div class="center" style="padding: 8px 0;">
    <div class="label">Amount received</div>
    <div style="font-size: 26px; font-weight: 700; margin-top: 4px;">${money(payment.amount)}</div>
  </div>
  <div class="solid"></div>
  <div class="row"><span class="label">Invoice total</span><span>${money(payment.invoice.total)}</span></div>`;
  openPrintWindow(slipShell("PAYMENT SLIP", orgName, body));
}
