import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@hotel-suite/ui";
import { formatPaise } from "@hotel-suite/shared";
import { api } from "../lib/api-client";

interface Outlet {
  id: string;
  name: string;
}
interface DiningTable {
  id: string;
  outletId: string;
  label: string;
}
interface Reservation {
  id: string;
  guest: { name: string };
  room: { roomNumber: string } | null;
}
interface MenuCategory {
  id: string;
  outletId: string;
  name: string;
}
interface Modifier {
  id: string;
  name: string;
  priceDeltaPaise: number;
}
interface ModifierGroup {
  id: string;
  name: string;
  modifiers: Modifier[];
}
interface MenuItem {
  id: string;
  outletId: string;
  categoryId: string;
  name: string;
  pricePaise: number;
  active: boolean;
  modifierGroups: ModifierGroup[];
}
interface OrderItemModifierRow {
  id: string;
  nameSnapshot: string;
  priceDeltaPaiseSnapshot: number;
}
interface OrderItem {
  id: string;
  nameSnapshot: string;
  pricePaiseSnapshot: number;
  quantity: number;
  status: "new" | "fired" | "prepared" | "cancelled";
  modifiers: OrderItemModifierRow[];
}
interface Order {
  id: string;
  status: string;
  table: { label: string } | null;
  reservationId: string | null;
  items: OrderItem[];
  bill: { id: string; status: string } | null;
}
interface Bill {
  id: string;
  billNumber: string;
  totalAmount: number;
  status: string;
}

function newClientId() {
  return crypto.randomUUID();
}

export function PosPage() {
  const queryClient = useQueryClient();
  const [outletId, setOutletId] = useState("");
  const [tableId, setTableId] = useState("");
  const [reservationId, setReservationId] = useState("");
  const [orderId, setOrderId] = useState<string | null>(null);
  const [pendingItem, setPendingItem] = useState<MenuItem | null>(null);
  const [pendingModifierIds, setPendingModifierIds] = useState<string[]>([]);
  const [billId, setBillId] = useState<string | null>(null);
  const [payments, setPayments] = useState<{ method: string; amountPaise: number }[]>([]);
  const [error, setError] = useState<string | null>(null);

  const { data: outlets } = useQuery<Outlet[]>({ queryKey: ["resource", "/outlets"], queryFn: () => api.get("/outlets") });
  const { data: tables } = useQuery<DiningTable[]>({
    queryKey: ["resource", "/tables", outletId],
    queryFn: () => api.get(`/tables?outletId=${outletId}`),
    enabled: !!outletId,
  });
  const { data: reservations } = useQuery<Reservation[]>({
    queryKey: ["resource", "/reservations", "checked_in"],
    queryFn: () => api.get("/reservations?status=checked_in"),
  });
  const { data: categories } = useQuery<MenuCategory[]>({
    queryKey: ["resource", "/menu/categories", outletId],
    queryFn: () => api.get(`/menu/categories?outletId=${outletId}`),
    enabled: !!outletId,
  });
  const { data: menuItems } = useQuery<MenuItem[]>({
    queryKey: ["resource", "/menu/items", outletId],
    queryFn: () => api.get(`/menu/items?outletId=${outletId}`),
    enabled: !!outletId,
  });
  const [activeCategoryId, setActiveCategoryId] = useState("");

  const orderQueryKey = ["resource", "/orders", orderId];
  const { data: order } = useQuery<Order>({
    queryKey: orderQueryKey,
    queryFn: () => api.get(`/orders/${orderId}`),
    enabled: !!orderId,
  });

  const billQueryKey = ["resource", "/bills", billId];
  const { data: bill } = useQuery<Bill>({
    queryKey: billQueryKey,
    queryFn: () => api.get(`/bills/${billId}`),
    enabled: !!billId,
  });

  const invalidateOrder = () => queryClient.invalidateQueries({ queryKey: orderQueryKey });

  const startOrderMutation = useMutation({
    mutationFn: () =>
      api.post("/orders", {
        clientOrderId: newClientId(),
        outletId,
        tableId: tableId || undefined,
        reservationId: reservationId || undefined,
        source: "pos",
      }),
    onSuccess: (created: Order) => setOrderId(created.id),
    onError: (e: Error) => setError(e.message),
  });

  const addItemMutation = useMutation({
    mutationFn: (payload: { menuItemId: string; modifierIds?: string[] }) =>
      api.post(`/orders/${orderId}/items`, payload),
    onSuccess: () => {
      invalidateOrder();
      setPendingItem(null);
      setPendingModifierIds([]);
    },
    onError: (e: Error) => setError(e.message),
  });

  const fireMutation = useMutation({
    mutationFn: () => api.post(`/orders/${orderId}/fire`),
    onSuccess: invalidateOrder,
    onError: (e: Error) => setError(e.message),
  });

  const generateBillMutation = useMutation({
    mutationFn: () => api.post("/bills", { orderId }),
    onSuccess: (created: Bill) => setBillId(created.id),
    onError: (e: Error) => setError(e.message),
  });

  const settleMutation = useMutation({
    mutationFn: () => api.post(`/bills/${billId}/settle`, { payments }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: billQueryKey });
      invalidateOrder();
    },
    onError: (e: Error) => setError(e.message),
  });

  function handleItemClick(item: MenuItem) {
    setError(null);
    if (item.modifierGroups.length === 0) {
      addItemMutation.mutate({ menuItemId: item.id });
      return;
    }
    setPendingItem(item);
    setPendingModifierIds([]);
  }

  function toggleModifier(id: string) {
    setPendingModifierIds((prev) => (prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]));
  }

  function newOrder() {
    setOrderId(null);
    setBillId(null);
    setPayments([]);
    setError(null);
  }

  const balanceDue = bill ? bill.totalAmount - payments.reduce((s, p) => s + p.amountPaise, 0) : 0;
  const newItemsCount = order?.items.filter((i) => i.status === "new").length ?? 0;
  const visibleItems = (menuItems ?? []).filter(
    (i) => i.active && (!activeCategoryId || i.categoryId === activeCategoryId)
  );

  return (
    <div className="grid h-[calc(100vh-57px)] grid-cols-1 gap-px bg-border lg:grid-cols-[220px_1fr_320px]">
      <div className="overflow-y-auto bg-background p-3">
        <h2 className="mb-2 text-sm font-semibold">Tables / Rooms</h2>
        <select
          className="mb-3 w-full rounded-md border border-input bg-background p-2 text-sm"
          value={outletId}
          onChange={(e) => {
            setOutletId(e.target.value);
            setTableId("");
          }}
          disabled={!!orderId}
        >
          <option value="">Select outlet...</option>
          {(outlets ?? []).map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>

        {!orderId ? (
          <>
            <div className="mb-3 flex flex-col gap-1">
              {(tables ?? []).map((t) => (
                <Button
                  key={t.id}
                  variant={tableId === t.id ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setTableId(t.id);
                    setReservationId("");
                  }}
                >
                  Table {t.label}
                </Button>
              ))}
            </div>
            <h3 className="mb-1 text-xs font-medium text-muted-foreground">Room service</h3>
            <select
              className="mb-3 w-full rounded-md border border-input bg-background p-2 text-sm"
              value={reservationId}
              onChange={(e) => {
                setReservationId(e.target.value);
                setTableId("");
              }}
            >
              <option value="">None</option>
              {(reservations ?? []).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.room?.roomNumber ?? "—"} · {r.guest.name}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              disabled={!outletId || (!tableId && !reservationId) || startOrderMutation.isPending}
              onClick={() => startOrderMutation.mutate()}
            >
              Start order
            </Button>
          </>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">
              {order?.table ? `Table ${order.table.label}` : "Room service"}
            </p>
            <Button size="sm" variant="outline" onClick={newOrder}>
              New order
            </Button>
          </div>
        )}
      </div>

      <div className="overflow-y-auto bg-background p-3">
        <h2 className="mb-2 text-sm font-semibold">Menu</h2>
        <div className="mb-3 flex flex-wrap gap-2">
          <Button variant={!activeCategoryId ? "default" : "outline"} size="sm" onClick={() => setActiveCategoryId("")}>
            All
          </Button>
          {(categories ?? []).map((c) => (
            <Button
              key={c.id}
              variant={activeCategoryId === c.id ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveCategoryId(c.id)}
            >
              {c.name}
            </Button>
          ))}
        </div>

        {pendingItem && (
          <div className="mb-3 flex flex-col gap-2 rounded-md border border-border bg-card p-3">
            <p className="text-sm font-medium">{pendingItem.name} — choose modifiers</p>
            {pendingItem.modifierGroups.map((g) => (
              <div key={g.id}>
                <p className="text-xs text-muted-foreground">{g.name}</p>
                {g.modifiers.map((m) => (
                  <label key={m.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={pendingModifierIds.includes(m.id)}
                      onChange={() => toggleModifier(m.id)}
                    />
                    {m.name} ({m.priceDeltaPaise >= 0 ? "+" : ""}
                    {formatPaise(m.priceDeltaPaise)})
                  </label>
                ))}
              </div>
            ))}
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={() => addItemMutation.mutate({ menuItemId: pendingItem.id, modifierIds: pendingModifierIds })}
              >
                Add to order
              </Button>
              <Button size="sm" variant="outline" onClick={() => setPendingItem(null)}>
                Cancel
              </Button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {visibleItems.map((item) => (
            <button
              key={item.id}
              disabled={!orderId}
              onClick={() => handleItemClick(item)}
              className="flex flex-col items-start rounded-md border border-border bg-card p-3 text-left text-sm disabled:opacity-50"
            >
              <span className="font-medium">{item.name}</span>
              <span className="tabular-nums text-muted-foreground">{formatPaise(item.pricePaise)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col overflow-y-auto bg-background p-3">
        <h2 className="mb-2 text-sm font-semibold">Current order</h2>
        {error && <p className="mb-2 text-sm text-destructive">{error}</p>}

        {!order ? (
          <p className="text-sm text-muted-foreground">Start an order to add items.</p>
        ) : (
          <>
            <div className="mb-3 flex-1 overflow-y-auto">
              {order.items.map((item) => (
                <div key={item.id} className="border-b border-border py-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span>
                      {item.quantity}x {item.nameSnapshot}
                    </span>
                    <span className="tabular-nums text-muted-foreground">{item.status}</span>
                  </div>
                  {item.modifiers.map((m) => (
                    <p key={m.id} className="pl-4 text-xs text-muted-foreground">
                      + {m.nameSnapshot}
                    </p>
                  ))}
                </div>
              ))}
            </div>

            {!bill ? (
              <div className="flex flex-col gap-2">
                <Button disabled={newItemsCount === 0 || fireMutation.isPending} onClick={() => fireMutation.mutate()}>
                  Send KOT ({newItemsCount} new)
                </Button>
                <Button
                  variant="outline"
                  disabled={!order.items.length || generateBillMutation.isPending}
                  onClick={() => generateBillMutation.mutate()}
                >
                  Generate bill
                </Button>
              </div>
            ) : bill.status === "settled" ? (
              <p className="text-sm text-muted-foreground">Bill {bill.billNumber} settled.</p>
            ) : (
              <div className="flex flex-col gap-2 rounded-md border border-border p-3">
                <p className="text-sm font-medium">Bill {bill.billNumber}: {formatPaise(bill.totalAmount)}</p>
                {payments.map((p, i) => (
                  <p key={i} className="text-xs text-muted-foreground">
                    {p.method}: {formatPaise(p.amountPaise)}
                  </p>
                ))}
                <p className="text-sm">Remaining: {formatPaise(balanceDue)}</p>
                <PaymentEntryForm
                  max={balanceDue}
                  onAdd={(method, amountPaise) => setPayments((prev) => [...prev, { method, amountPaise }])}
                  hasRoom={!!order.reservationId}
                />
                <Button
                  disabled={balanceDue !== 0 || settleMutation.isPending}
                  onClick={() => settleMutation.mutate()}
                >
                  Settle
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function PaymentEntryForm({
  max,
  hasRoom,
  onAdd,
}: {
  max: number;
  hasRoom: boolean;
  onAdd: (method: string, amountPaise: number) => void;
}) {
  const [method, setMethod] = useState("cash");
  const [amount, setAmount] = useState("");

  return (
    <div className="flex items-center gap-2">
      <select className="rounded-md border border-input bg-background p-1 text-sm" value={method} onChange={(e) => setMethod(e.target.value)}>
        <option value="cash">Cash</option>
        <option value="card">Card</option>
        <option value="upi">UPI</option>
        {hasRoom && <option value="room_charge">Charge to room</option>}
      </select>
      <input
        type="number"
        className="w-24 rounded-md border border-input bg-background p-1 text-sm"
        placeholder="Rupees"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
      />
      <Button
        size="sm"
        disabled={!amount || Number(amount) <= 0}
        onClick={() => {
          onAdd(method, Math.round(Number(amount) * 100));
          setAmount("");
        }}
      >
        Add
      </Button>
      <span className="text-xs text-muted-foreground">of {formatPaise(max)}</span>
    </div>
  );
}
