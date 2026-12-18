import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router";
import { Button } from "@hotel-suite/ui";
import { formatPaise } from "@hotel-suite/shared";
import { api } from "../lib/api-client";

interface FolioLine {
  id: string;
  lineType: "charge" | "discount" | "reversal";
  chargeCategory: string;
  description: string;
  grossAmount: number;
  reversalOfId: string | null;
  createdAt: string;
}
interface Payment {
  id: string;
  amountPaise: number;
  method: string;
  createdAt: string;
}
interface Refund {
  id: string;
  amountPaise: number;
  createdAt: string;
}
interface Invoice {
  id: string;
  invoiceNumber: string;
}
interface Folio {
  id: string;
  status: "open" | "closed";
  guest: { name: string };
  reservation: { id: string; room: { roomNumber: string } | null; roomType: { name: string } } | null;
  lines: FolioLine[];
  payments: Payment[];
  refunds: Refund[];
  invoices: Invoice[];
  charges: number;
  paid: number;
  refunded: number;
  balance: number;
}
interface ReasonCode {
  id: string;
  label: string;
}
interface Bill {
  id: string;
  billNumber: string;
  status: "open" | "settled" | "voided";
  totalAmount: number;
}

export function FolioPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const queryKey = ["resource", `/folios/${id}`];

  const { data: folio, isLoading } = useQuery<Folio>({
    queryKey,
    queryFn: () => api.get(`/folios/${id}`),
  });
  const { data: reasonCodes } = useQuery<ReasonCode[]>({
    queryKey: ["resource", "/reason-codes"],
    queryFn: () => api.get("/reason-codes"),
  });
  const reservationId = folio?.reservation?.id;
  const { data: bills } = useQuery<Bill[]>({
    queryKey: ["resource", "/bills", reservationId],
    queryFn: () => api.get(`/bills?reservationId=${reservationId}`),
    enabled: !!reservationId,
  });
  const openBills = (bills ?? []).filter((b) => b.status === "open");

  const [chargeDesc, setChargeDesc] = useState("");
  const [chargeAmount, setChargeAmount] = useState("");
  const [chargeType, setChargeType] = useState<"charge" | "discount">("charge");
  const [chargeReasonId, setChargeReasonId] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [voidingLineId, setVoidingLineId] = useState<string | null>(null);
  const [voidReasonId, setVoidReasonId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey });

  const addLineMutation = useMutation({
    mutationFn: () =>
      api.post(`/folios/${id}/lines`, {
        lineType: chargeType,
        chargeCategory: "misc",
        description: chargeDesc,
        amountPaise: Math.round(Number(chargeAmount) * 100),
        reasonCodeId: chargeType === "discount" ? chargeReasonId : undefined,
      }),
    onSuccess: () => {
      setChargeDesc("");
      setChargeAmount("");
      invalidate();
    },
    onError: (e: Error) => setError(e.message),
  });

  const voidMutation = useMutation({
    mutationFn: (lineId: string) =>
      api.post(`/folios/${id}/lines/${lineId}/void`, { reasonCodeId: voidReasonId }),
    onSuccess: () => {
      setVoidingLineId(null);
      setVoidReasonId("");
      invalidate();
    },
    onError: (e: Error) => setError(e.message),
  });

  const paymentMutation = useMutation({
    mutationFn: () =>
      api.post(`/folios/${id}/payments`, {
        amountPaise: Math.round(Number(paymentAmount) * 100),
        method: paymentMethod,
      }),
    onSuccess: () => {
      setPaymentAmount("");
      invalidate();
    },
    onError: (e: Error) => setError(e.message),
  });

  const checkoutMutation = useMutation({
    mutationFn: () => api.post(`/folios/${id}/checkout`),
    onSuccess: invalidate,
    // Checkout posts remaining room charges (committed) before checking the
    // balance (which can then reject) — so even a failed checkout can have
    // changed the folio server-side. Re-fetch either way, not just on success.
    onError: (e: Error) => {
      setError(e.message);
      invalidate();
    },
  });

  async function downloadInvoice(invoiceId: string) {
    const blob = await api.getBlob(`/invoices/${invoiceId}/pdf`);
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank");
  }

  function handleAddLine(e: FormEvent) {
    e.preventDefault();
    setError(null);
    addLineMutation.mutate();
  }

  function handleAddPayment(e: FormEvent) {
    e.preventDefault();
    setError(null);
    paymentMutation.mutate();
  }

  if (isLoading || !folio) return <div className="p-8 text-sm text-muted-foreground">Loading…</div>;

  const closed = folio.status === "closed";

  return (
    <div className="p-4 sm:p-8">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">{folio.guest.name}</h1>
          <p className="text-sm text-muted-foreground">
            {folio.reservation?.room?.roomNumber ?? "—"} · {folio.reservation?.roomType.name}
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm text-muted-foreground">Balance</p>
          <p className="text-lg font-semibold tabular-nums">{formatPaise(folio.balance)}</p>
        </div>
      </div>

      {error && <p className="mb-3 text-sm text-destructive">{error}</p>}

      <div className="mb-4 overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-left text-sm">
          <thead className="bg-secondary text-secondary-foreground">
            <tr>
              <th className="p-2 font-medium">Description</th>
              <th className="p-2 font-medium">Amount</th>
              <th className="p-2" />
            </tr>
          </thead>
          <tbody>
            {folio.lines.map((line) => (
              <tr key={line.id} className="border-t border-border">
                <td className="p-2">{line.description}</td>
                <td className="p-2 tabular-nums">{formatPaise(line.grossAmount)}</td>
                <td className="p-2 text-right">
                  {!closed && line.lineType !== "reversal" && !lineAlreadyVoided(folio.lines, line.id) && (
                    <Button variant="ghost" size="sm" onClick={() => setVoidingLineId(line.id)}>
                      Void
                    </Button>
                  )}
                </td>
              </tr>
            ))}
            {folio.payments.map((p) => (
              <tr key={p.id} className="border-t border-border text-muted-foreground">
                <td className="p-2">Payment ({p.method})</td>
                <td className="p-2 tabular-nums">-{formatPaise(p.amountPaise)}</td>
                <td className="p-2" />
              </tr>
            ))}
            {folio.refunds.map((r) => (
              <tr key={r.id} className="border-t border-border text-muted-foreground">
                <td className="p-2">Refund</td>
                <td className="p-2 tabular-nums">{formatPaise(r.amountPaise)}</td>
                <td className="p-2" />
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {voidingLineId && (
        <div className="mb-4 flex items-center gap-2 rounded-md border border-border bg-card p-3">
          <span className="text-sm">Reason:</span>
          <select
            className="rounded-md border border-input bg-background p-1 text-sm"
            value={voidReasonId}
            onChange={(e) => setVoidReasonId(e.target.value)}
          >
            <option value="">Select...</option>
            {(reasonCodes ?? []).map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
          <Button
            size="sm"
            disabled={!voidReasonId}
            onClick={() => voidMutation.mutate(voidingLineId)}
          >
            Confirm void
          </Button>
          <Button size="sm" variant="outline" onClick={() => setVoidingLineId(null)}>
            Cancel
          </Button>
        </div>
      )}

      {!closed && (
        <div className="mb-4 grid gap-4 sm:grid-cols-2">
          <form onSubmit={handleAddLine} className="flex flex-col gap-2 rounded-md border border-border bg-card p-3">
            <span className="text-sm font-medium">Add charge or discount</span>
            <select
              className="rounded-md border border-input bg-background p-2 text-sm"
              value={chargeType}
              onChange={(e) => setChargeType(e.target.value as "charge" | "discount")}
            >
              <option value="charge">Charge</option>
              <option value="discount">Discount</option>
            </select>
            <input
              className="rounded-md border border-input bg-background p-2 text-sm"
              placeholder="Description"
              value={chargeDesc}
              onChange={(e) => setChargeDesc(e.target.value)}
              required
            />
            <input
              type="number"
              step="0.01"
              className="rounded-md border border-input bg-background p-2 text-sm"
              placeholder="Amount (rupees)"
              value={chargeAmount}
              onChange={(e) => setChargeAmount(e.target.value)}
              required
            />
            {chargeType === "discount" && (
              <select
                className="rounded-md border border-input bg-background p-2 text-sm"
                value={chargeReasonId}
                onChange={(e) => setChargeReasonId(e.target.value)}
                required
              >
                <option value="">Reason...</option>
                {(reasonCodes ?? []).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            )}
            <Button type="submit" size="sm" disabled={addLineMutation.isPending}>
              Add
            </Button>
          </form>

          <form onSubmit={handleAddPayment} className="flex flex-col gap-2 rounded-md border border-border bg-card p-3">
            <span className="text-sm font-medium">Record payment</span>
            <select
              className="rounded-md border border-input bg-background p-2 text-sm"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
            >
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="upi">UPI</option>
              <option value="other">Other</option>
            </select>
            <input
              type="number"
              step="0.01"
              className="rounded-md border border-input bg-background p-2 text-sm"
              placeholder="Amount (rupees)"
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(e.target.value)}
              required
            />
            <Button type="submit" size="sm" disabled={paymentMutation.isPending}>
              Record payment
            </Button>
          </form>
        </div>
      )}

      {!closed ? (
        <>
          {openBills.length > 0 && (
            <p className="mb-2 text-sm text-amber-600 dark:text-amber-400">
              Heads up: {openBills.length} restaurant bill(s) still open ({openBills.map((b) => b.billNumber).join(", ")}) —
              settle them before the guest leaves if they haven't already paid.
            </p>
          )}
          <Button onClick={() => checkoutMutation.mutate()} disabled={checkoutMutation.isPending}>
            Check out
          </Button>
        </>
      ) : (
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Checked out.</span>
          {folio.invoices.map((inv) => (
            <Button key={inv.id} variant="outline" size="sm" onClick={() => downloadInvoice(inv.id)}>
              Download invoice {inv.invoiceNumber}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

function lineAlreadyVoided(lines: FolioLine[], lineId: string): boolean {
  return lines.some((l) => l.reversalOfId === lineId);
}
