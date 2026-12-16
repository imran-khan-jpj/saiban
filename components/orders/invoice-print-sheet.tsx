/* eslint-disable @next/next/no-img-element */
"use client";

import type { Order } from "@/app/api/orders/use-get-all";
import {
  getOrderBalanceSummary,
  getOrderItems,
  resolveOrderCustomer,
  resolveOrderItemProduct,
} from "@/lib/order-safe";
import {
  calculateOrderSummary,
  formatDiscountAmount,
  ORDER_SUMMARY_LABELS,
} from "@/lib/order-summary";
import {
  formatCurrency,
  formatDate,
  formatLocation,
  parseCurrency,
} from "@/lib/utils";
import {
  FORM_10_HEADER_LABEL,
  FORM_10_WARRANTY_BODY,
  FORM_10_WARRANTY_HEADING,
  FORM_10_WARRANTY_PARTY_B,
  formatWarrantyBuyerLine,
  MANUFACTURER_ADDRESS,
  MANUFACTURER_DRAP_ENLISTMENT,
  MANUFACTURER_NAME,
} from "./constants";

interface InvoicePrintSheetProps {
  order: Order;
  customNote?: string;
}

function discountedUnitPrice(
  unitPrice: Order["items"][number]["unitPrice"],
  discountPercentage: number,
): number {
  const price = parseCurrency(unitPrice);
  return price - (price * discountPercentage) / 100;
}

/**
 * HTML invoice layout matching `OrderPDFV2` for instant on-screen Print Preview
 * and multi-page browser printing via `@media print` CSS.
 */
export function InvoicePrintSheet({
  order,
  customNote,
}: InvoicePrintSheetProps) {
  const items = getOrderItems(order);
  const totalQty = items.reduce((sum, item) => sum + item.quantity, 0);
  const summary = calculateOrderSummary(order);
  const customer = resolveOrderCustomer(order.customerId);

  const address = formatLocation({
    streetAddress: customer.streetAddress,
    city: customer.city,
    state: customer.state,
  });

  const balance = getOrderBalanceSummary(order);
  const trimmedNote = customNote?.trim() ?? "";

  return (
    <article
      className="invoice-print-sheet mx-auto w-full max-w-[210mm] rounded-sm bg-white p-6 text-[#0f172a] shadow-md sm:p-8"
      style={{
        fontFamily: "Helvetica, Arial, sans-serif",
        lineHeight: 1.35,
      }}
    >
      {/* Header */}
      <header className="invoice-print-header flex items-center justify-between gap-3 border-b-2 border-[#0d9488] pb-2.5">
        <img
          src="/logos/roots-logo.jpeg"
          alt="Roots Pharma logo"
          className="h-[96px] w-[132px] shrink-0 object-contain"
        />

        <div className="min-w-0 flex-1 px-2 text-center">
          <p className="text-[10px] font-semibold uppercase tracking-[0.5px] text-[#64748b]">
            Manufactured By
          </p>
          <h1 className="text-[15px] font-bold leading-tight text-[#0f172a]">
            {MANUFACTURER_NAME}
          </h1>
          <p className="mt-0.5 text-[10px] text-[#334155]">
            {MANUFACTURER_ADDRESS}
          </p>
          <p className="mt-0.5 text-[10px] font-bold tracking-[0.4px] text-[#0d9488]">
            {MANUFACTURER_DRAP_ENLISTMENT}
          </p>
          <p className="mt-0.5 text-[9.5px] text-[#64748b]">
            Email:{" "}
            <strong className="font-bold text-[#334155]">
              saqibch51700@gmail.com
            </strong>
            <span className="inline-block w-3" />
            Phone:{" "}
            <strong className="font-bold text-[#334155]">0316 7072121</strong>
          </p>
        </div>

        <img
          src="/logos/saiban-logo.jpeg"
          alt="Marketing By Saiban logo"
          className="h-[74px] w-[98px] shrink-0 object-contain"
        />
      </header>

      {/* Title Band */}
      <div className="mt-3.5 mb-3 flex items-center justify-between gap-3">
        <div className="text-[19px] font-bold tracking-[0.8px] text-[#0f172a]">
          <span className="text-[#0d9488]">INVOICE</span> / WARRANTY
        </div>
        <div className="text-[11px] font-bold tracking-[0.5px] text-[#334155]">
          {FORM_10_HEADER_LABEL}
        </div>
      </div>

      {/* Meta Cards */}
      <section className="invoice-print-meta mb-3.5 grid grid-cols-2 gap-3">
        <div className="overflow-hidden rounded-[6px] border border-[#cbd5e1]">
          <div className="border-b border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1">
            <span className="text-[9.5px] font-bold tracking-[0.6px] text-[#0d9488]">
              INVOICE DETAILS
            </span>
          </div>
          <div className="space-y-1 px-2.5 py-2 text-[10.5px]">
            <div className="flex gap-2">
              <span className="w-[32%] shrink-0 text-[#64748b]">
                Invoice No
              </span>
              <span className="w-[68%] font-bold text-[#0f172a]">
                {order.invoiceNumber || "-"}
              </span>
            </div>
            <div className="flex gap-2">
              <span className="w-[32%] shrink-0 text-[#64748b]">Date</span>
              <span className="w-[68%] font-bold text-[#0f172a]">
                {formatDate(order.createdAt)}
              </span>
            </div>
            <div className="flex gap-2">
              <span className="w-[32%] shrink-0 text-[#64748b]">Payment</span>
              <span className="w-[68%] font-bold capitalize text-[#0f172a]">
                {order.paymentMethod
                  ? order.paymentMethod.replace("_", " ")
                  : "-"}
              </span>
            </div>
          </div>
        </div>

        <div className="overflow-hidden rounded-[6px] border border-[#cbd5e1]">
          <div className="border-b border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1">
            <span className="text-[9.5px] font-bold tracking-[0.6px] text-[#0d9488]">
              BILL TO
            </span>
          </div>
          <div className="space-y-1 px-2.5 py-2 text-[10.5px]">
            <div className="flex gap-2">
              <span className="w-[32%] shrink-0 text-[#64748b]">Name</span>
              <span className="w-[68%] font-bold text-[#0f172a]">
                {customer.fullName || "-"}
              </span>
            </div>
            <div className="flex gap-2">
              <span className="w-[32%] shrink-0 text-[#64748b]">Phone</span>
              <span className="w-[68%] font-bold text-[#0f172a]">
                {customer.phoneNumber || "-"}
              </span>
            </div>
            <div className="flex gap-2">
              <span className="w-[32%] shrink-0 text-[#64748b]">Address</span>
              <span className="w-[68%] font-bold text-[#0f172a]">
                {address || "-"}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Line Items Table */}
      <div className="invoice-print-table-wrap overflow-hidden rounded-[4px] border border-[#cbd5e1]">
        <table className="invoice-print-table w-full table-fixed border-collapse text-[10px]">
          <thead>
            <tr className="bg-[#0f172a] text-white">
              <th className="w-[4%] border-r border-[#334155] px-1 py-1.5 text-center text-[9.5px] font-bold">
                #
              </th>
              <th className="w-[16%] border-r border-[#334155] px-1.5 py-1.5 text-left text-[9.5px] font-bold">
                Item
              </th>
              <th className="w-[11%] border-r border-[#334155] px-1.5 py-1.5 text-left text-[9.5px] font-bold">
                Batch No
              </th>
              <th className="w-[9%] border-r border-[#334155] px-1.5 py-1.5 text-left text-[9.5px] font-bold">
                Packing
              </th>
              <th className="w-[8%] border-r border-[#334155] px-1.5 py-1.5 text-left text-[9.5px] font-bold">
                MFG
              </th>
              <th className="w-[8%] border-r border-[#334155] px-1.5 py-1.5 text-left text-[9.5px] font-bold">
                EXP
              </th>
              <th className="w-[5%] border-r border-[#334155] px-1 py-1.5 text-right text-[9.5px] font-bold">
                Qty
              </th>
              <th className="w-[10%] border-r border-[#334155] px-1.5 py-1.5 text-right text-[9.5px] font-bold">
                Retail
              </th>
              <th className="w-[6%] border-r border-[#334155] px-1 py-1.5 text-right text-[9.5px] font-bold">
                Disc%
              </th>
              <th className="w-[11%] border-r border-[#334155] px-1.5 py-1.5 text-right text-[9.5px] font-bold">
                Disc Price
              </th>
              <th className="w-[12%] px-1.5 py-1.5 text-right text-[9.5px] font-bold">
                Net Value
              </th>
            </tr>
          </thead>

          <tbody>
            {items.map((item, index) => {
              const zebra = index % 2 === 1;
              const product = resolveOrderItemProduct(item);
              const rowBg = zebra ? "bg-[#f1f5f9]" : "bg-white";

              return (
                <tr
                  key={`${product.id ?? "deleted"}-${index}`}
                  className={`invoice-print-row border-t border-[#e2e8f0] ${rowBg}`}
                >
                  <td className="border-r border-[#e2e8f0] px-1 py-1.5 text-center align-middle text-[#334155]">
                    {index + 1}
                  </td>
                  <td className="border-r border-[#e2e8f0] px-1.5 py-1.5 text-left align-middle font-bold text-[#0f172a] [overflow-wrap:anywhere]">
                    {product.name}
                    {product.isArchived && (
                      <span className="ml-1 text-[8.5px] font-normal text-[#64748b]">
                        (Archived)
                      </span>
                    )}
                  </td>
                  <td className="border-r border-[#e2e8f0] px-1.5 py-1.5 text-left align-middle text-[#334155] [overflow-wrap:anywhere]">
                    {product.batchNo || "-"}
                  </td>
                  <td className="border-r border-[#e2e8f0] px-1.5 py-1.5 text-left align-middle text-[#334155] [overflow-wrap:anywhere]">
                    {product.packing || "-"}
                  </td>
                  <td className="border-r border-[#e2e8f0] px-1.5 py-1.5 text-left align-middle text-[#334155]">
                    {product.mfg || "-"}
                  </td>
                  <td className="border-r border-[#e2e8f0] px-1.5 py-1.5 text-left align-middle text-[#334155]">
                    {product.expiry || "-"}
                  </td>
                  <td className="border-r border-[#e2e8f0] px-1 py-1.5 text-right align-middle tabular-nums text-[#334155]">
                    {item.quantity}
                  </td>
                  <td className="border-r border-[#e2e8f0] px-1.5 py-1.5 text-right align-middle tabular-nums text-[#334155]">
                    {formatCurrency(item.unitPrice)}
                  </td>
                  <td className="border-r border-[#e2e8f0] px-1 py-1.5 text-right align-middle tabular-nums text-[#334155]">
                    {`${item.discountPercentage}%`}
                  </td>
                  <td className="border-r border-[#e2e8f0] px-1.5 py-1.5 text-right align-middle tabular-nums text-[#334155]">
                    {formatCurrency(
                      discountedUnitPrice(
                        item.unitPrice,
                        item.discountPercentage,
                      ),
                    )}
                  </td>
                  <td className="px-1.5 py-1.5 text-right align-middle font-bold tabular-nums text-[#0f172a]">
                    {formatCurrency(item.lineTotal)}
                  </td>
                </tr>
              );
            })}

            {/* Totals Row */}
            <tr className="invoice-print-row border-t-[1.5px] border-[#cbd5e1] bg-[#f8fafc] font-bold text-[#0f172a]">
              <td className="border-r border-[#e2e8f0] px-1 py-1.5" />
              <td className="border-r border-[#e2e8f0] px-1.5 py-1.5 text-left">
                Totals
              </td>
              <td className="border-r border-[#e2e8f0] px-1.5 py-1.5" />
              <td className="border-r border-[#e2e8f0] px-1.5 py-1.5" />
              <td className="border-r border-[#e2e8f0] px-1.5 py-1.5" />
              <td className="border-r border-[#e2e8f0] px-1.5 py-1.5" />
              <td className="border-r border-[#e2e8f0] px-1 py-1.5 text-right tabular-nums">
                {totalQty}
              </td>
              <td className="border-r border-[#e2e8f0] px-1.5 py-1.5" />
              <td className="border-r border-[#e2e8f0] px-1 py-1.5" />
              <td className="border-r border-[#e2e8f0] px-1.5 py-1.5" />
              <td className="px-1.5 py-1.5 text-right tabular-nums">
                {formatCurrency(summary.grandTotal)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Bottom Region: Item Count, Optional Remarks & Totals Summary */}
      <section className="invoice-print-bottom mt-5 flex items-start gap-4">
        <div className="w-[55%]">
          <div className="mb-2.5 inline-flex items-center rounded-[4px] border border-[#0d9488] bg-[#f0fdfa] px-2.5 py-1 text-[10.5px] font-bold text-[#0d9488]">
            Total Items: {items.length} &middot; Total Qty: {totalQty}
          </div>

          {trimmedNote ? (
            <div className="rounded-[6px] border border-[#e2e8f0] bg-[#f8fafc] p-2.5">
              <div className="mb-1 text-[10.5px] font-bold text-[#0f172a]">
                Additional Remarks
              </div>
              <p className="whitespace-pre-wrap break-words text-[9.5px] leading-[1.45] text-[#334155]">
                {customNote}
              </p>
            </div>
          ) : null}
        </div>

        <div className="w-[45%]">
          <div className="overflow-hidden rounded-[6px] border border-[#cbd5e1]">
            <div className="border-b border-[#e2e8f0] bg-[#f8fafc] px-3 py-1.5">
              <span className="text-[11px] font-bold tracking-[0.4px] text-[#0f172a]">
                Invoice Summary
              </span>
            </div>

            <div className="px-3 pt-1.5 pb-1 text-[11px]">
              <div className="flex items-center justify-between border-b border-[#e2e8f0] py-1">
                <span className="text-[#64748b]">
                  {ORDER_SUMMARY_LABELS.grossSubtotal}
                </span>
                <span className="font-bold tabular-nums text-[#334155]">
                  {formatCurrency(summary.grossSubtotal)}
                </span>
              </div>

              {summary.hasDiscount && (
                <div className="flex items-center justify-between border-b border-[#e2e8f0] py-1">
                  <span className="text-[#64748b]">
                    {ORDER_SUMMARY_LABELS.discount}
                  </span>
                  <span className="font-bold tabular-nums text-[#334155]">
                    {formatDiscountAmount(summary.discountTotal)}
                  </span>
                </div>
              )}

              {summary.hasGst && (
                <div className="flex items-center justify-between border-b border-[#e2e8f0] py-1">
                  <span className="text-[#64748b]">
                    {ORDER_SUMMARY_LABELS.gst}
                  </span>
                  <span className="font-bold tabular-nums text-[#334155]">
                    {formatCurrency(summary.gstTotal)}
                  </span>
                </div>
              )}

              <div
                className={`flex items-center justify-between py-1 ${
                  balance ? "border-b border-[#e2e8f0]" : ""
                }`}
              >
                <span className="font-bold text-[#0f172a]">
                  {ORDER_SUMMARY_LABELS.grandTotal}
                </span>
                <span className="font-bold tabular-nums text-[#334155]">
                  {formatCurrency(summary.grandTotal)}
                </span>
              </div>

              {balance && (
                <div className="flex items-center justify-between py-1">
                  <span className="text-[#64748b]">Previous Balance</span>
                  <span className="font-bold tabular-nums text-[#334155]">
                    {formatCurrency(balance.previousBalance.amount)}
                  </span>
                </div>
              )}
            </div>

            {balance && (
              <div className="flex items-center justify-between bg-[#0f172a] px-3 py-2 text-white">
                <div>
                  <div className="text-[11.5px] font-bold">Net Payable</div>
                  <div className="text-[8.5px] text-[#94a3b8]">
                    Previous balance + grand total
                  </div>
                </div>
                <div className="text-[15px] font-bold tabular-nums">
                  {formatCurrency(balance.netPayable.amount)}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Permanent Form 10 Legal Warranty Footer */}
      <section className="invoice-print-warranty mt-4 border-t border-[#cbd5e1] pt-3">
        <p className="text-[9.5px] leading-[1.45] text-[#1e293b]">
          <strong className="font-bold text-[#0f172a]">
            {FORM_10_WARRANTY_HEADING}
          </strong>{" "}
          {FORM_10_WARRANTY_BODY}
        </p>

        <div className="mt-2 space-y-1 text-[9.5px] leading-[1.4] text-[#1e293b]">
          <div>
            <strong className="font-bold text-[#0f172a]">A.</strong>{" "}
            {formatWarrantyBuyerLine(customer.fullName, address)}
          </div>
          <div>
            <strong className="font-bold text-[#0f172a]">B.</strong>{" "}
            {FORM_10_WARRANTY_PARTY_B}
          </div>
        </div>

        <div className="mt-5 flex items-end justify-between text-[10px] text-[#334155]">
          <div>
            Date:{" "}
            <strong className="font-bold text-[#0f172a]">
              {formatDate(order.createdAt)}
            </strong>
          </div>
          <div>
            Authorized Signature:{" "}
            <span className="inline-block w-[170px] border-b border-[#334155]" />
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-4 flex items-center justify-between border-t border-[#e2e8f0] pt-1.5 text-[9px] text-[#64748b]">
        <span>
          {MANUFACTURER_NAME} &middot; Computer-generated invoice
        </span>
        <span>{order.invoiceNumber || order._id}</span>
      </footer>
    </article>
  );
}
