import type { Paise } from "./money.js";

/**
 * GST math lives only here (see CLAUDE.md). Splits a tax-exclusive amount into
 * CGST+SGST (intra-state) or IGST (inter-state) at a single slab rate.
 */
export interface GstSplit {
  taxableAmount: Paise;
  cgst: Paise;
  sgst: Paise;
  igst: Paise;
  total: Paise;
}

export function splitGst(
  taxableAmount: Paise,
  ratePercent: number,
  interState: boolean
): GstSplit {
  const totalTax = Math.round((taxableAmount * ratePercent) / 100);

  if (interState) {
    return {
      taxableAmount,
      cgst: 0,
      sgst: 0,
      igst: totalTax,
      total: taxableAmount + totalTax,
    };
  }

  const half = Math.round(totalTax / 2);
  return {
    taxableAmount,
    cgst: half,
    sgst: totalTax - half,
    igst: 0,
    total: taxableAmount + totalTax,
  };
}
