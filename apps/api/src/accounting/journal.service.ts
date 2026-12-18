import { Injectable } from "@nestjs/common";
import { Prisma } from "@hotel-suite/db";

export interface JournalLineInput {
  accountCode: string;
  debitPaise?: number;
  creditPaise?: number;
}

export interface PostJournalInput {
  businessDate: Date;
  description: string;
  sourceType: string;
  sourceId: string;
  lines: JournalLineInput[];
}

/**
 * Builds a journal line from a signed amount (as FolioLine/splitGst already
 * produce — negative for a discount/reversal) without the caller having to
 * flip debit/credit by hand: a charge's normal side is "debit" for the AR
 * account, "credit" for revenue — a discount's negative amount naturally
 * swaps each into the opposite column, which is exactly correct double-entry
 * behavior (Dr Revenue / Cr AR) for reducing a prior charge.
 */
export function signedLine(
  accountCode: string,
  signedAmountPaise: number,
  normalSide: "debit" | "credit"
): JournalLineInput {
  const abs = Math.abs(signedAmountPaise);
  if (abs === 0) return { accountCode };
  const isNormalDirection = signedAmountPaise >= 0;
  const useDebit = normalSide === "debit" ? isNormalDirection : !isNormalDirection;
  return useDebit ? { accountCode, debitPaise: abs } : { accountCode, creditPaise: abs };
}

/**
 * The one place a balanced journal entry gets created. Takes the raw
 * transaction client (same reasoning as ActivityLogService.recordTx — a
 * posting hook always runs inside the enclosing business transaction, so a
 * crash mid-event can't post a charge without its journal entry or vice
 * versa) and the caller's hotelId (tx isn't auto-stamped, same as everywhere
 * else a raw tx is used).
 */
@Injectable()
export class JournalService {
  async post(tx: Prisma.TransactionClient, hotelId: string, input: PostJournalInput) {
    const totalDebit = input.lines.reduce((sum, l) => sum + (l.debitPaise ?? 0), 0);
    const totalCredit = input.lines.reduce((sum, l) => sum + (l.creditPaise ?? 0), 0);
    if (totalDebit !== totalCredit) {
      throw new Error(
        `Journal entry for ${input.sourceType}:${input.sourceId} does not balance: debit ${totalDebit} paise != credit ${totalCredit} paise`
      );
    }

    const codes = [...new Set(input.lines.map((l) => l.accountCode))];
    const accounts = await tx.account.findMany({ where: { hotelId, code: { in: codes } } });
    const byCode = new Map(accounts.map((a) => [a.code, a]));
    for (const code of codes) {
      if (!byCode.has(code)) throw new Error(`Unknown account code "${code}" for this hotel`);
    }

    const entry = await tx.journalEntry.create({
      data: {
        hotelId,
        businessDate: input.businessDate,
        description: input.description,
        sourceType: input.sourceType,
        sourceId: input.sourceId,
      },
    });

    await tx.journalLine.createMany({
      data: input.lines
        .filter((l) => (l.debitPaise ?? 0) !== 0 || (l.creditPaise ?? 0) !== 0)
        .map((l) => ({
          hotelId,
          journalEntryId: entry.id,
          accountId: byCode.get(l.accountCode)!.id,
          debitPaise: l.debitPaise ?? 0,
          creditPaise: l.creditPaise ?? 0,
        })),
    });

    return entry;
  }
}
