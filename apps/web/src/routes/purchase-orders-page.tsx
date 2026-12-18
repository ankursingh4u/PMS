import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@hotel-suite/ui";
import { formatPaise } from "@hotel-suite/shared";
import { api } from "../lib/api-client";

interface Vendor {
  id: string;
  name: string;
}
interface Store {
  id: string;
  name: string;
}
interface Item {
  id: string;
  name: string;
  unit: string;
}
interface PurchaseOrderLine {
  id: string;
  itemId: string;
  item: Item;
  quantity: number;
  expectedPricePaise: number;
  receivedQuantity: number;
}
interface PurchaseOrder {
  id: string;
  vendor: Vendor;
  store: Store;
  status: "draft" | "sent" | "received" | "cancelled";
  lines: PurchaseOrderLine[];
  orderedAt: string;
}

interface DraftLine {
  itemId: string;
  quantity: string;
  expectedPricePaise: string;
}

const EMPTY_LINE: DraftLine = { itemId: "", quantity: "", expectedPricePaise: "" };

export function PurchaseOrdersPage() {
  const queryClient = useQueryClient();
  const { data: vendors } = useQuery<Vendor[]>({ queryKey: ["resource", "/vendors"], queryFn: () => api.get("/vendors") });
  const { data: stores } = useQuery<Store[]>({ queryKey: ["resource", "/stores"], queryFn: () => api.get("/stores") });
  const { data: items } = useQuery<Item[]>({ queryKey: ["resource", "/items"], queryFn: () => api.get("/items") });
  const poQueryKey = ["resource", "/purchase-orders"];
  const { data: purchaseOrders, isLoading } = useQuery<PurchaseOrder[]>({
    queryKey: poQueryKey,
    queryFn: () => api.get("/purchase-orders"),
  });

  const [showForm, setShowForm] = useState(false);
  const [vendorId, setVendorId] = useState("");
  const [storeId, setStoreId] = useState("");
  const [lines, setLines] = useState<DraftLine[]>([{ ...EMPTY_LINE }]);
  const [formError, setFormError] = useState<string | null>(null);

  const [receivingId, setReceivingId] = useState<string | null>(null);
  const [receiveLines, setReceiveLines] = useState<Record<string, { quantity: string; pricePaise: string }>>({});
  const [receiveError, setReceiveError] = useState<string | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: poQueryKey });

  const createMutation = useMutation({
    mutationFn: () =>
      api.post("/purchase-orders", {
        vendorId,
        storeId,
        lines: lines
          .filter((l) => l.itemId)
          .map((l) => ({
            itemId: l.itemId,
            quantity: Number(l.quantity),
            expectedPricePaise: Math.round(Number(l.expectedPricePaise) * 100),
          })),
      }),
    onSuccess: () => {
      invalidate();
      setShowForm(false);
      setVendorId("");
      setStoreId("");
      setLines([{ ...EMPTY_LINE }]);
    },
    onError: (e: Error) => setFormError(e.message),
  });

  const receiveMutation = useMutation({
    mutationFn: (id: string) => {
      const po = (purchaseOrders ?? []).find((p) => p.id === id);
      const lines = (po?.lines ?? [])
        .filter((l) => receiveLines[l.id]?.quantity)
        .map((l) => ({
          itemId: l.itemId,
          quantity: Number(receiveLines[l.id].quantity),
          pricePaise: Math.round(Number(receiveLines[l.id].pricePaise || "0") * 100),
        }));
      return api.post(`/purchase-orders/${id}/receive`, { lines });
    },
    onSuccess: () => {
      invalidate();
      setReceivingId(null);
      setReceiveLines({});
    },
    onError: (e: Error) => setReceiveError(e.message),
  });

  function updateLine(index: number, patch: Partial<DraftLine>) {
    setLines((prev) => prev.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  }
  function addLine() {
    setLines((prev) => [...prev, { ...EMPTY_LINE }]);
  }
  function removeLine(index: number) {
    setLines((prev) => prev.filter((_, i) => i !== index));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    createMutation.mutate();
  }

  function openReceive(po: PurchaseOrder) {
    setReceivingId(po.id);
    setReceiveError(null);
    const initial: Record<string, { quantity: string; pricePaise: string }> = {};
    for (const line of po.lines) {
      const remaining = Number(line.quantity) - Number(line.receivedQuantity);
      initial[line.id] = { quantity: remaining > 0 ? String(remaining) : "", pricePaise: String(line.expectedPricePaise / 100) };
    }
    setReceiveLines(initial);
  }

  return (
    <div className="p-4 sm:p-8">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Purchase orders</h1>
        <Button onClick={() => setShowForm(true)}>New</Button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="mb-6 flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-muted-foreground">Vendor</span>
              <select className="rounded-md border border-input bg-background p-2" value={vendorId} onChange={(e) => setVendorId(e.target.value)} required>
                <option value="">Select...</option>
                {(vendors ?? []).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-muted-foreground">Store</span>
              <select className="rounded-md border border-input bg-background p-2" value={storeId} onChange={(e) => setStoreId(e.target.value)} required>
                <option value="">Select...</option>
                {(stores ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Lines</span>
            {lines.map((line, i) => (
              <div key={i} className="flex items-center gap-2">
                <select
                  className="flex-1 rounded-md border border-input bg-background p-2 text-sm"
                  value={line.itemId}
                  onChange={(e) => updateLine(i, { itemId: e.target.value })}
                  required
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
                  onChange={(e) => updateLine(i, { quantity: e.target.value })}
                  required
                />
                <input
                  type="number"
                  step="0.01"
                  placeholder="Price/unit (₹)"
                  className="w-32 rounded-md border border-input bg-background p-2 text-sm"
                  value={line.expectedPricePaise}
                  onChange={(e) => updateLine(i, { expectedPricePaise: e.target.value })}
                  required
                />
                <Button type="button" variant="ghost" size="sm" onClick={() => removeLine(i)}>
                  ×
                </Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={addLine}>
              Add line
            </Button>
          </div>

          {formError && <p className="text-sm text-destructive">{formError}</p>}

          <div className="flex gap-2">
            <Button type="submit" disabled={createMutation.isPending}>
              Create
            </Button>
            <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}

      <div className="flex flex-col gap-3">
        {(purchaseOrders ?? []).map((po) => (
          <div key={po.id} className="rounded-lg border border-border bg-card p-4">
            <div className="mb-2 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">
                  {po.vendor.name} · {po.store.name}
                </p>
                <p className="text-xs text-muted-foreground">{po.status}</p>
              </div>
              {po.status !== "cancelled" && po.status !== "received" && (
                <Button size="sm" variant="outline" onClick={() => openReceive(po)}>
                  Receive
                </Button>
              )}
            </div>
            <table className="w-full text-left text-sm">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="p-1 font-medium">Item</th>
                  <th className="p-1 font-medium">Ordered</th>
                  <th className="p-1 font-medium">Received</th>
                  <th className="p-1 font-medium">Price/unit</th>
                </tr>
              </thead>
              <tbody>
                {po.lines.map((line) => (
                  <tr key={line.id} className="border-t border-border">
                    <td className="p-1">
                      {line.item.name} ({line.item.unit})
                    </td>
                    <td className="p-1 tabular-nums">{line.quantity}</td>
                    <td className="p-1 tabular-nums">{line.receivedQuantity}</td>
                    <td className="p-1 tabular-nums">{formatPaise(line.expectedPricePaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {receivingId === po.id && (
              <div className="mt-3 flex flex-col gap-2 rounded-md border border-border p-3">
                <p className="text-sm font-medium">Record receipt</p>
                {po.lines.map((line) => (
                  <div key={line.id} className="flex items-center gap-2">
                    <span className="w-40 text-sm">{line.item.name}</span>
                    <input
                      type="number"
                      step="0.001"
                      placeholder="Qty received"
                      className="w-28 rounded-md border border-input bg-background p-1 text-sm"
                      value={receiveLines[line.id]?.quantity ?? ""}
                      onChange={(e) =>
                        setReceiveLines((prev) => ({ ...prev, [line.id]: { ...prev[line.id], quantity: e.target.value, pricePaise: prev[line.id]?.pricePaise ?? "" } }))
                      }
                    />
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Price/unit (₹)"
                      className="w-28 rounded-md border border-input bg-background p-1 text-sm"
                      value={receiveLines[line.id]?.pricePaise ?? ""}
                      onChange={(e) =>
                        setReceiveLines((prev) => ({ ...prev, [line.id]: { ...prev[line.id], pricePaise: e.target.value, quantity: prev[line.id]?.quantity ?? "" } }))
                      }
                    />
                  </div>
                ))}
                {receiveError && <p className="text-sm text-destructive">{receiveError}</p>}
                <div className="flex gap-2">
                  <Button size="sm" disabled={receiveMutation.isPending} onClick={() => receiveMutation.mutate(po.id)}>
                    Confirm receipt
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setReceivingId(null)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
