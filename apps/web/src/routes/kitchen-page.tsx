import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@hotel-suite/ui";
import { api } from "../lib/api-client";

interface Outlet {
  id: string;
  name: string;
}
interface OrderItemRow {
  id: string;
  nameSnapshot: string;
  quantity: number;
  status: "new" | "fired" | "prepared" | "cancelled";
}
interface KotRow {
  id: string;
  sequenceNo: number;
  firedAt: string;
  order: { table: { label: string } | null; outlet: { name: string } };
  items: OrderItemRow[];
}

function minutesSince(iso: string, now: number) {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
}

/**
 * Our data model tracks two kitchen-relevant item states (fired, prepared) —
 * "cooking" from the spec's three-column layout isn't a real tracked state,
 * so this collapses to New (fired) / Ready (prepared) with an elapsed-time
 * badge standing in for the "timer on each" requirement.
 */
export function KitchenPage() {
  const queryClient = useQueryClient();
  const [outletId, setOutletId] = useState("");
  const [station, setStation] = useState<"kitchen" | "bar" | "other" | "">("kitchen");
  const [now, setNow] = useState(() => Date.now());

  const { data: outlets } = useQuery<Outlet[]>({ queryKey: ["resource", "/outlets"], queryFn: () => api.get("/outlets") });

  const queryKey = ["resource", "/kots", outletId, station];
  const { data: kots } = useQuery<KotRow[]>({
    queryKey,
    queryFn: () => api.get(`/kots?outletId=${outletId}${station ? `&station=${station}` : ""}`),
    enabled: !!outletId,
    refetchInterval: 5000,
  });

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);

  const prepareMutation = useMutation({
    mutationFn: ({ kotId, itemId }: { kotId: string; itemId: string }) =>
      api.patch(`/kots/${kotId}/items/${itemId}/prepare`, {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  const newCards = (kots ?? [])
    .map((kot) => ({ kot, items: kot.items.filter((i) => i.status === "fired") }))
    .filter((c) => c.items.length > 0);
  const readyCards = (kots ?? [])
    .map((kot) => ({ kot, items: kot.items.filter((i) => i.status === "prepared") }))
    .filter((c) => c.items.length > 0);

  return (
    <div className="p-4 sm:p-8">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">Kitchen display</h1>
        <select
          className="rounded-md border border-input bg-background p-2 text-sm"
          value={outletId}
          onChange={(e) => setOutletId(e.target.value)}
        >
          <option value="">Select outlet...</option>
          {(outlets ?? []).map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
        <select
          className="rounded-md border border-input bg-background p-2 text-sm"
          value={station}
          onChange={(e) => setStation(e.target.value as typeof station)}
        >
          <option value="">All stations</option>
          <option value="kitchen">Kitchen</option>
          <option value="bar">Bar</option>
          <option value="other">Other</option>
        </select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <h2 className="mb-2 text-sm font-semibold text-muted-foreground">New</h2>
          <div className="flex flex-col gap-3">
            {newCards.map(({ kot, items }) => (
              <div key={kot.id} className="rounded-lg border border-border bg-card p-3">
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="font-medium">
                    KOT #{kot.sequenceNo} · {kot.order.table ? `Table ${kot.order.table.label}` : "Room order"}
                  </span>
                  <span className="text-muted-foreground">{minutesSince(kot.firedAt, now)}m</span>
                </div>
                {items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between py-1 text-sm">
                    <span>
                      {item.quantity}x {item.nameSnapshot}
                    </span>
                    <Button size="sm" variant="outline" onClick={() => prepareMutation.mutate({ kotId: kot.id, itemId: item.id })}>
                      Mark ready
                    </Button>
                  </div>
                ))}
              </div>
            ))}
            {newCards.length === 0 && <p className="text-sm text-muted-foreground">Nothing new.</p>}
          </div>
        </div>

        <div>
          <h2 className="mb-2 text-sm font-semibold text-muted-foreground">Ready</h2>
          <div className="flex flex-col gap-3">
            {readyCards.map(({ kot, items }) => (
              <div key={kot.id} className="rounded-lg border border-border bg-card p-3 opacity-70">
                <div className="mb-2 text-sm font-medium">
                  KOT #{kot.sequenceNo} · {kot.order.table ? `Table ${kot.order.table.label}` : "Room order"}
                </div>
                {items.map((item) => (
                  <p key={item.id} className="py-1 text-sm">
                    {item.quantity}x {item.nameSnapshot}
                  </p>
                ))}
              </div>
            ))}
            {readyCards.length === 0 && <p className="text-sm text-muted-foreground">Nothing ready yet.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
