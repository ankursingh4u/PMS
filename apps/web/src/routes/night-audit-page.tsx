import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@hotel-suite/ui";
import { formatPaise } from "@hotel-suite/shared";
import { api } from "../lib/api-client";

interface Precheck {
  businessDate: string | null;
  inHouseCount: number;
  inHouseStays: { guestName: string; roomNumber: string | null }[];
  openShiftsCount: number;
  openBillsCount: number;
  warnings: string[];
}
interface CloseResult {
  alreadyClosed: boolean;
  businessDate: string;
  postedCount: number;
  totalDebitPaise: number;
  totalCreditPaise: number;
}

export function NightAuditPage() {
  const queryClient = useQueryClient();
  const precheckKey = ["resource", "/night-audit/precheck"];
  const { data: precheck, isLoading } = useQuery<Precheck>({
    queryKey: precheckKey,
    queryFn: () => api.get("/night-audit/precheck"),
  });

  const [result, setResult] = useState<CloseResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const closeMutation = useMutation({
    mutationFn: () => api.post("/night-audit/close"),
    onSuccess: (data: CloseResult) => {
      setResult(data);
      setError(null);
      queryClient.invalidateQueries({ queryKey: precheckKey });
    },
    onError: (e: Error) => setError(e.message),
  });

  return (
    <div className="mx-auto max-w-lg p-4 sm:p-8">
      <h1 className="mb-4 text-xl font-semibold">Night audit</h1>

      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}

      {precheck && (
        <div className="mb-6 flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
          <p className="text-sm">
            Business date: <span className="font-medium">{precheck.businessDate?.slice(0, 10) ?? "—"}</span>
          </p>
          <p className="text-sm text-muted-foreground">{precheck.inHouseCount} guest(s) in house</p>

          {precheck.warnings.length > 0 ? (
            <div className="flex flex-col gap-1">
              {precheck.warnings.map((w, i) => (
                <p key={i} className="text-sm text-amber-600 dark:text-amber-400">
                  ⚠ {w}
                </p>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No warnings.</p>
          )}
        </div>
      )}

      {error && <p className="mb-3 text-sm text-destructive">{error}</p>}

      {result && (
        <div className="mb-4 rounded-lg border border-border bg-card p-4 text-sm">
          {result.alreadyClosed ? (
            <p>This business day was already closed.</p>
          ) : (
            <>
              <p className="font-medium">Closed {result.businessDate.slice(0, 10)}</p>
              <p className="text-muted-foreground">{result.postedCount} room charge(s) posted</p>
              <p className="text-muted-foreground">
                Debits {formatPaise(result.totalDebitPaise)} = Credits {formatPaise(result.totalCreditPaise)} — books balance.
              </p>
            </>
          )}
        </div>
      )}

      <Button disabled={closeMutation.isPending} onClick={() => closeMutation.mutate()}>
        Close day
      </Button>
    </div>
  );
}
