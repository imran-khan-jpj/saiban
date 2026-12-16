export const FORM_10_HEADER_LABEL = "FORM 10 [See Rule 9(2)]";
export const INVOICE_WARRANTY_TITLE = "INVOICE / WARRANTY";

export const MANUFACTURER_NAME = "Roots Pharma (Pvt.) Ltd.";
export const MANUFACTURER_ADDRESS =
  "Plot # 602, Sundar Industrial Estate, Raiwind Road, Lahore, Pakistan.";
export const MANUFACTURER_DRAP_ENLISTMENT = "DRAP ENLISTMENT #00553";

export const FORM_10_WARRANTY_HEADING = "WARRANTY (Form 10 — See Rule 9(2)):";
export const FORM_10_WARRANTY_BODY =
  "It is hereby certified and I undertake that the above-mentioned finished products of the specified batch number (or lot number) supplied by me do not contravene any provision of the Drug Act / DRAP Act 2012 and the rules framed thereunder. The authorized agent (with a valid distribution authority letter) shall pass on this warranty to the retailers in his area of jurisdiction during the supply of medicine and health products.";
export const FORM_10_WARRANTY_PARTY_B =
  "Roots Pharma (Pvt.) Ltd., Plot # 602, Sundar Industrial Estate, Raiwind Road, Lahore, Pakistan.";

/**
 * Formats the buyer line (`A.`) for the permanent Form 10 warranty footer
 * without leaving a trailing comma when the address is empty.
 */
export function formatWarrantyBuyerLine(
  customerName?: string | null,
  customerAddress?: string | null,
): string {
  const name = customerName?.trim() ?? "";
  const address = customerAddress?.trim() ?? "";

  if (name && address) {
    return `${name}, ${address}`;
  }
  if (name) {
    return name;
  }
  if (address) {
    return address;
  }
  return "-";
}

export const DEFAULT_INVOICE_WARRANTY_NOTE = "";
