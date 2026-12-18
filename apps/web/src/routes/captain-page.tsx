import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@hotel-suite/ui";
import { formatPaise } from "@hotel-suite/shared";
import { api } from "../lib/api-client";
import {
  flushQueue,
  getQueue,
  saveQueueItem,
  type QueuedOrder,
  type QueuedOrderItem,
} from "../lib/offline-queue";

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
interface MenuItem {
  id: string;
  outletId: string;
  categoryId: string;
  name: string;
  pricePaise: number;
  active: boolean;
}

type Target = { outletId: string; tableId?: string; reservationId?: string; label: string };
type Tab = "tables" | "rooms" | "orders";

export function CaptainPage() {
  const [tab, setTab] = useState<Tab>("tables");
  const [target, setTarget] = useState<Target | null>(null);
  const [queue, setQueue] = useState<QueuedOrder[]>([]);

  async function refreshQueue() {
    setQueue(await getQueue());
  }

  useEffect(() => {
    refreshQueue();
    flushQueue().then(refreshQueue);
    const onOnline = () => flushQueue().then(refreshQueue);
    window.addEventListener("online", onOnline);
    const interval = setInterval(() => flushQueue().then(refreshQueue), 10000);
    return () => {
      window.removeEventListener("online", onOnline);
      clearInterval(interval);
    };
  }, []);

  if (target) {
    return (
      <CartBuilder
        target={target}
        onDone={() => {
          setTarget(null);
          refreshQueue();
        }}
        onBack={() => setTarget(null)}
      />
    );
  }

  return (
    <div className="flex h-[calc(100vh-57px)] flex-col">
      <div className="flex-1 overflow-y-auto p-4">
        {tab === "tables" && <TablesTab onPick={setTarget} />}
        {tab === "rooms" && <RoomsTab onPick={setTarget} />}
        {tab === "orders" && <OrdersTab queue={queue} />}
      </div>
      <nav className="grid grid-cols-3 border-t border-border">
        {(["tables", "rooms", "orders"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`p-3 text-sm capitalize ${tab === t ? "font-semibold text-foreground" : "text-muted-foreground"}`}
          >
            {t}
            {t === "orders" && queue.length > 0 && ` (${queue.length})`}
          </button>
        ))}
      </nav>
    </div>
  );
}

function TablesTab({ onPick }: { onPick: (t: Target) => void }) {
  const { data: outlets } = useQuery<Outlet[]>({ queryKey: ["resource", "/outlets"], queryFn: () => api.get("/outlets") });
  const [outletId, setOutletId] = useState("");
  const { data: tables } = useQuery<DiningTable[]>({
    queryKey: ["resource", "/tables", outletId],
    queryFn: () => api.get(`/tables?outletId=${outletId}`),
    enabled: !!outletId,
  });

  return (
    <div className="flex flex-col gap-3">
      <select className="rounded-md border border-input bg-background p-2 text-sm" value={outletId} onChange={(e) => setOutletId(e.target.value)}>
        <option value="">Select outlet...</option>
        {(outlets ?? []).map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
      <div className="grid grid-cols-3 gap-2">
        {(tables ?? []).map((t) => (
          <Button key={t.id} variant="outline" onClick={() => onPick({ outletId, tableId: t.id, label: `Table ${t.label}` })}>
            {t.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

function RoomsTab({ onPick }: { onPick: (t: Target) => void }) {
  const { data: outlets } = useQuery<Outlet[]>({ queryKey: ["resource", "/outlets"], queryFn: () => api.get("/outlets") });
  const { data: reservations } = useQuery<Reservation[]>({
    queryKey: ["resource", "/reservations", "checked_in"],
    queryFn: () => api.get("/reservations?status=checked_in"),
  });
  const outletId = outlets?.[0]?.id ?? "";

  return (
    <div className="flex flex-col gap-2">
      {(reservations ?? []).map((r) => (
        <Button
          key={r.id}
          variant="outline"
          disabled={!outletId}
          onClick={() => onPick({ outletId, reservationId: r.id, label: `${r.room?.roomNumber ?? "—"} · ${r.guest.name}` })}
        >
          {r.room?.roomNumber ?? "—"} · {r.guest.name}
        </Button>
      ))}
      {(reservations ?? []).length === 0 && <p className="text-sm text-muted-foreground">No checked-in guests.</p>}
    </div>
  );
}

function OrdersTab({ queue }: { queue: QueuedOrder[] }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted-foreground">Queued orders waiting to send (will retry automatically):</p>
      {queue.map((q) => (
        <div key={q.id} className="rounded-md border border-border p-2 text-sm">
          <p className="font-medium">{q.tableId ?? q.reservationId}</p>
          <p className="text-xs text-muted-foreground">
            {q.orderServerId ? "Order created" : "Not yet sent"} · {q.pendingItems.length} item(s) pending
            {q.fire && !q.fired ? " · KOT not yet fired" : ""}
          </p>
        </div>
      ))}
      {queue.length === 0 && <p className="text-sm text-muted-foreground">Nothing queued — everything has sent.</p>}
    </div>
  );
}

function CartBuilder({ target, onDone, onBack }: { target: Target; onDone: () => void; onBack: () => void }) {
  const { data: categories } = useQuery<MenuCategory[]>({
    queryKey: ["resource", "/menu/categories", target.outletId],
    queryFn: () => api.get(`/menu/categories?outletId=${target.outletId}`),
  });
  const { data: menuItems } = useQuery<MenuItem[]>({
    queryKey: ["resource", "/menu/items", target.outletId],
    queryFn: () => api.get(`/menu/items?outletId=${target.outletId}`),
  });
  const [activeCategoryId, setActiveCategoryId] = useState("");
  const [cart, setCart] = useState<QueuedOrderItem[]>([]);
  const [sending, setSending] = useState(false);

  const visibleItems = (menuItems ?? []).filter((i) => i.active && (!activeCategoryId || i.categoryId === activeCategoryId));
  const itemsById = new Map((menuItems ?? []).map((i) => [i.id, i]));

  function addToCart(menuItemId: string) {
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItemId === menuItemId);
      if (existing) {
        return prev.map((c) => (c.menuItemId === menuItemId ? { ...c, quantity: (c.quantity ?? 1) + 1 } : c));
      }
      return [...prev, { menuItemId, quantity: 1 }];
    });
  }

  async function sendOrder() {
    setSending(true);
    const queued: QueuedOrder = {
      id: crypto.randomUUID(),
      outletId: target.outletId,
      tableId: target.tableId,
      reservationId: target.reservationId,
      pendingItems: cart,
      fire: true,
      fired: false,
      createdAt: Date.now(),
    };
    // Persist locally FIRST — if the network call below fails (airplane
    // mode), the order survives and flushQueue() resumes it later.
    await saveQueueItem(queued);
    await flushQueue();
    setSending(false);
    onDone();
  }

  return (
    <div className="flex h-[calc(100vh-57px)] flex-col p-4">
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-lg font-semibold">{target.label}</h1>
        <Button variant="outline" size="sm" onClick={onBack}>
          Back
        </Button>
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        <Button variant={!activeCategoryId ? "default" : "outline"} size="sm" onClick={() => setActiveCategoryId("")}>
          All
        </Button>
        {(categories ?? []).map((c) => (
          <Button key={c.id} variant={activeCategoryId === c.id ? "default" : "outline"} size="sm" onClick={() => setActiveCategoryId(c.id)}>
            {c.name}
          </Button>
        ))}
      </div>

      <div className="mb-3 flex-1 overflow-y-auto">
        <div className="grid grid-cols-2 gap-2">
          {visibleItems.map((item) => (
            <button
              key={item.id}
              onClick={() => addToCart(item.id)}
              className="flex flex-col items-start rounded-md border border-border bg-card p-3 text-left text-sm"
            >
              <span className="font-medium">{item.name}</span>
              <span className="tabular-nums text-muted-foreground">{formatPaise(item.pricePaise)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-border pt-3">
        {cart.map((c) => (
          <p key={c.menuItemId} className="text-sm">
            {c.quantity}x {itemsById.get(c.menuItemId)?.name ?? c.menuItemId}
          </p>
        ))}
        <Button className="mt-2 w-full" disabled={cart.length === 0 || sending} onClick={sendOrder}>
          Send order ({cart.length})
        </Button>
      </div>
    </div>
  );
}
