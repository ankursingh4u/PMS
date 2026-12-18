/** Stable codes for the standard chart of accounts seeded per hotel — see prisma/seed.ts. */
export const ACCOUNT_CODES = {
  CASH: "1000",
  BANK: "1010",
  ACCOUNTS_RECEIVABLE: "1100",
  INVENTORY_ASSET: "1200",
  ACCOUNTS_PAYABLE: "2000",
  ROOM_REVENUE: "4000",
  FB_REVENUE: "4100",
  OTHER_REVENUE: "4200",
  GST_OUTPUT_CGST: "2100",
  GST_OUTPUT_SGST: "2110",
  GST_OUTPUT_IGST: "2120",
  COGS: "5000",
  WASTAGE_EXPENSE: "5100",
  CASH_SHORT_OVER: "5200",
} as const;

/** cash/card/upi all settle to Bank in practice (card/UPI clear to the bank account, not literal cash-in-hand); only "cash" hits the till. */
export function cashOrBankAccount(method: string): string {
  return method === "cash" ? ACCOUNT_CODES.CASH : ACCOUNT_CODES.BANK;
}

/** FolioLine.chargeCategory -> the revenue account its journal entry should credit. */
export function revenueAccountForCategory(chargeCategory: string): string {
  if (chargeCategory === "room") return ACCOUNT_CODES.ROOM_REVENUE;
  if (chargeCategory === "restaurant") return ACCOUNT_CODES.FB_REVENUE;
  return ACCOUNT_CODES.OTHER_REVENUE;
}
