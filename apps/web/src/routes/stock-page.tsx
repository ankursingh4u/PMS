import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@hotel-suite/ui";
import { api } from "../lib/api-client";

interface Store {
  id: string;
  name: string;
}
interface Item {
  id: string;
  name: string;
  unit: string;
}
interface OnHandRow {
  itemId: string;
  itemName: string;
  unit: string;
  onHand: number;
}
interface IssueLine {
  itemId: string;
  quantity: string;
}

export function StockPage() {
  const queryClient = useQueryClient();
  const { data: stores } = useQuery<Store[]>({ queryKey: ["resource", "/stores"], queryFn: () => api.get("/stores") });
  const { data: items } = useQuery<Item[]>({ queryKey: ["resource", "/items"], queryFn: () => api.get("/items") });
  const [storeId, setStoreId] = useState("");

  const onHandKey = ["resource", "/stock", storeId];
  const { data: onHand, isLoading } = useQuery<OnHandRow[]>({
    queryKey: onHandKey,
    queryFn: () => api.get(`/stock?storeId=${storeId}`),
    enabled: !!storeId,
  });

  const [showIssueForm, setShowIssueForm] = useState(false);
  const [toStoreId, setToStoreId] = useState("");
  const [issueReason, setIssueReason] = useState("");
  const [issueLines, setIssueLines] = useState<IssueLine[]>([{ itemId: "", quantity: "" }]);
  const [issueError, setIssueError] = useState<string | null>(null);

  const [showWastageForm, setShowWastageForm] = useState(false);
  const [wastageItemId, setWastageItemId] = useState("");
  const [wastageQuantity, setWastageQuantity] = useState("");
  const [wastageReason, setWastageReason] = useState("");
  const [wastageError, setWastageError] = useState<string | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: onHandKey });

  const issueMutation = useMutation({
    mutationFn: () =>
      api.post("/stock/issues", {
        fromStoreId: storeId,
        toStoreId: toStoreId || undefined,
        reasonNote: issueReason || undefined,
        lines: issueLines.filter((l) => l.itemId).map((l) => ({ itemId: l.itemId, quantity: Number(l.quantity) })),
      }),
    onSuccess: () => {
      invalidate();
      setShowIssueForm(false);
      setToStoreId("");
      setIssueReason("");
      setIssueLines([{ itemId: "", quantity: "" }]);
    },
    onError: (e: Error) => setIssueError(e.message),
  });

  const wastageMutation = useMutation({
    mutationFn: () =>
      api.post("/stock/wastage", {
        storeId,
        itemId: wastageItemId,
        quantity: Number(wastageQuantity),
        reasonNote: wastageReason,
      }),
    onSuccess: () => {
      invalidate();
      setShowWastageForm(false);
      setWastageItemId("");
      setWastageQuantity("");
      setWastageReason("");
    },
    onError: (e: Error) => setWastageError(e.message),
  });

  function updateIssueLine(i: number, patch: Partial<IssueLine>) {
    setIssueLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }

  return (
    <div className="p-4 sm:p-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Stock</h1>
        <div className="flex gap-2">
          <Button variant="outline" disabled={!storeId} onClick={() => setShowIssueForm(true)}>
            Issue stock
          </Button>
          <Button variant="outline" disabled={!storeId} onClick={() => setShowWastageForm(true)}>
            Record wastage
          </Button>
        </div>
      </div>

      <label className="mb-4 flex max-w-xs flex-col gap-1 text-sm">
        <span className="text-muted-foreground">Store</span>
        <select className="rounded-md border border-input bg-background p-2" value={storeId} onChange={(e) => setStoreId(e.target.value)}>
          <option value="">Select...</option>
          {(stores ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>

      {showIssueForm && (
        <div className="mb-6 flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
          <p className="text-sm font-medium">Issue stock from this store</p>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Destination store (leave blank if issued out of the system)</span>
            <select className="rounded-md border border-input bg-background p-2" value={toStoreId} onChange={(e) => setToStoreId(e.target.value)}>
              <option value="">None</option>
              {(stores ?? []).filter((s) => s.id !== storeId).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <input
            className="rounded-md border border-input bg-background p-2 text-sm"
            placeholder="Reason (optional)"
            value={issueReason}
            onChange={(e) => setIssueReason(e.target.value)}
          />
          {issueLines.map((line, i) => (
            <div key={i} className="flex items-center gap-2">
              <select
                className="flex-1 rounded-md border border-input bg-background p-2 text-sm"
                value={line.itemId}
                onChange={(e) => updateIssueLine(i, { itemId: e.target.value })}
              >
                <option value="">Item...</option>
                {(items ?? []).map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.name} ({it.unit})
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.001"
                placeholder="Qty"
                className="w-24 rounded-md border border-input bg-background p-2 text-sm"
                value={line.quantity}
                onChange={(e) => updateIssueLine(i, { quantity: e.target.value })}
              />
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => setIssueLines((prev) => [...prev, { itemId: "", quantity: "" }])}>
            Add line
          </Button>
          {issueError && <p className="text-sm text-destructive">{issueError}</p>}
          <div className="flex gap-2">
            <Button size="sm" disabled={issueMutation.isPending} onClick={() => issueMutation.mutate()}>
              Submit
            </Button>
            <Button size="sm" variant="outline" onClick={() => setShowIssueForm(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {showWastageForm && (
        <div className="mb-6 flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
          <p className="text-sm font-medium">Record wastage</p>
          <select className="rounded-md border border-input bg-background p-2 text-sm" value={wastageItemId} onChange={(e) => setWastageItemId(e.target.value)}>
            <option value="">Item...</option>
            {(items ?? []).map((it) => (
              <option key={it.id} value={it.id}>
                {it.name} ({it.unit})
              </option>
            ))}
          </select>
          <input
            type="number"
            step="0.001"
            placeholder="Quantity"
            className="rounded-md border border-input bg-background p-2 text-sm"
            value={wastageQuantity}
            onChange={(e) => setWastageQuantity(e.target.value)}
          />
          <input
            placeholder="Reason"
            className="rounded-md border border-input bg-background p-2 text-sm"
            value={wastageReason}
            onChange={(e) => setWastageReason(e.target.value)}
          />
          {wastageError && <p className="text-sm text-destructive">{wastageError}</p>}
          <div className="flex gap-2">
            <Button size="sm" disabled={wastageMutation.isPending} onClick={() => wastageMutation.mutate()}>
              Submit
            </Button>
            <Button size="sm" variant="outline" onClick={() => setShowWastageForm(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}

      {storeId && onHand && (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-secondary text-secondary-foreground">
              <tr>
                <th className="p-2 font-medium">Item</th>
                <th className="p-2 font-medium">On hand</th>
                <th className="p-2 font-medium">Unit</th>
              </tr>
            </thead>
            <tbody>
              {onHand.map((row) => (
                <tr key={row.itemId} className="border-t border-border">
                  <td className="p-2">{row.itemName}</td>
                  <td className="p-2 tabular-nums">{row.onHand}</td>
                  <td className="p-2">{row.unit}</td>
                </tr>
              ))}
              {onHand.length === 0 && (
                <tr>
                  <td colSpan={3} className="p-2 text-muted-foreground">
                    No stock movements yet for this store.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
