import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@hotel-suite/ui";
import { formatPaise } from "@hotel-suite/shared";
import { api } from "../lib/api-client";

interface CashierShift {
  id: string;
  openedAt: string;
  openingFloatPaise: number;
  status: "open" | "closed";
}
interface VendorBill {
  id: string;
  vendor: { name: string };
  billNumber: string | null;
  amountPaise: number;
  status: "open" | "paid";
  payments: { amountPaise: number }[];
}

export function AccountsPage() {
  const queryClient = useQueryClient();

  const shiftKey = ["resource", "/cashier-shifts/current"];
  const { data: shiftData } = useQuery<{ shift: CashierShift | null }>({
    queryKey: shiftKey,
    queryFn: () => api.get("/cashier-shifts/current"),
  });
  const shift = shiftData?.shift ?? null;
  const [openingFloat, setOpeningFloat] = useState("");
  const [countedCash, setCountedCash] = useState("");
  const [shiftError, setShiftError] = useState<string | null>(null);
  const [closeResult, setCloseResult] = useState<{ expectedCashPaise: number; variance: number } | null>(null);

  const openShiftMutation = useMutation({
    mutationFn: () => api.post("/cashier-shifts/open", { openingFloatPaise: Math.round(Number(openingFloat || "0") * 100) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: shiftKey });
      setOpeningFloat("");
    },
    onError: (e: Error) => setShiftError(e.message),
  });

  const closeShiftMutation = useMutation({
    mutationFn: () => api.post(`/cashier-shifts/${shift!.id}/close`, { countedCashPaise: Math.round(Number(countedCash || "0") * 100) }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: shiftKey });
      setCountedCash("");
      setCloseResult({ expectedCashPaise: result.expectedCashPaise, variance: result.variance });
    },
    onError: (e: Error) => setShiftError(e.message),
  });

  const billsKey = ["resource", "/vendor-bills"];
  const { data: vendorBills } = useQuery<VendorBill[]>({ queryKey: billsKey, queryFn: () => api.get("/vendor-bills") });
  const [payingId, setPayingId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("cash");
  const [payError, setPayError] = useState<string | null>(null);

  const payMutation = useMutation({
    mutationFn: () =>
      api.post("/vendor-payments", {
        vendorBillId: payingId,
        amountPaise: Math.round(Number(payAmount) * 100),
        method: payMethod,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: billsKey });
      setPayingId(null);
      setPayAmount("");
    },
    onError: (e: Error) => setPayError(e.message),
  });

  function openPay(bill: VendorBill) {
    const paid = bill.payments.reduce((s, p) => s + p.amountPaise, 0);
    setPayingId(bill.id);
    setPayAmount(((bill.amountPaise - paid) / 100).toFixed(2));
    setPayError(null);
  }

  return (
    <div className="p-4 sm:p-8">
      <h1 className="mb-4 text-xl font-semibold">Accounts</h1>

      <div className="mb-6 rounded-lg border border-border bg-card p-4">
        <h2 className="mb-2 text-sm font-semibold">Cashier shift</h2>
        {shiftError && <p className="mb-2 text-sm text-destructive">{shiftError}</p>}
        {closeResult && (
          <p className="mb-2 text-sm text-muted-foreground">
            Expected {formatPaise(closeResult.expectedCashPaise)}, variance {formatPaise(closeResult.variance)}
          </p>
        )}
        {!shift ? (
          <div className="flex items-center gap-2">
            <input
              type="number"
              step="0.01"
              placeholder="Opening float (₹)"
              className="w-40 rounded-md border border-input bg-background p-2 text-sm"
              value={openingFloat}
              onChange={(e) => setOpeningFloat(e.target.value)}
            />
            <Button size="sm" disabled={openShiftMutation.isPending} onClick={() => openShiftMutation.mutate()}>
              Open shift
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <p className="text-sm text-muted-foreground">
              Open since {new Date(shift.openedAt).toLocaleTimeString()} · float {formatPaise(shift.openingFloatPaise)}
            </p>
            <input
              type="number"
              step="0.01"
              placeholder="Counted cash (₹)"
              className="w-40 rounded-md border border-input bg-background p-2 text-sm"
              value={countedCash}
              onChange={(e) => setCountedCash(e.target.value)}
            />
            <Button size="sm" disabled={closeShiftMutation.isPending} onClick={() => closeShiftMutation.mutate()}>
              Close shift
            </Button>
          </div>
        )}
      </div>

      <h2 className="mb-2 text-sm font-semibold">Vendor bills</h2>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-left text-sm">
          <thead className="bg-secondary text-secondary-foreground">
            <tr>
              <th className="p-2 font-medium">Vendor</th>
              <th className="p-2 font-medium">Amount</th>
              <th className="p-2 font-medium">Status</th>
              <th className="p-2" />
            </tr>
          </thead>
          <tbody>
            {(vendorBills ?? []).map((bill) => (
              <tr key={bill.id} className="border-t border-border">
                <td className="p-2">{bill.vendor.name}</td>
                <td className="p-2 tabular-nums">{formatPaise(bill.amountPaise)}</td>
                <td className="p-2">{bill.status}</td>
                <td className="p-2 text-right">
                  {bill.status === "open" && (
                    <Button variant="ghost" size="sm" onClick={() => openPay(bill)}>
                      Pay
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {payingId && (
        <div className="mt-4 flex items-center gap-2 rounded-md border border-border bg-card p-3">
          <select className="rounded-md border border-input bg-background p-2 text-sm" value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="upi">UPI</option>
            <option value="other">Other</option>
          </select>
          <input
            type="number"
            step="0.01"
            className="w-32 rounded-md border border-input bg-background p-2 text-sm"
            value={payAmount}
            onChange={(e) => setPayAmount(e.target.value)}
          />
          {payError && <p className="text-sm text-destructive">{payError}</p>}
          <Button size="sm" disabled={payMutation.isPending} onClick={() => payMutation.mutate()}>
            Record payment
          </Button>
          <Button size="sm" variant="outline" onClick={() => setPayingId(null)}>
            Cancel
          </Button>
        </div>
      )}
    </div>
  );
}
