import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { Button } from "@hotel-suite/ui";
import { formatPaise } from "@hotel-suite/shared";
import { api } from "../lib/api-client";

interface MenuCategory {
  id: string;
  name: string;
}
interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  pricePaise: number;
  active: boolean;
}
interface Menu {
  categories: MenuCategory[];
  items: MenuItem[];
}

/** Guest-facing, no login — reached by scanning a table or room QR code. */
export function GuestOrderPage() {
  const { token } = useParams<{ token: string }>();
  const [cart, setCart] = useState<Record<string, number>>({});
  const [activeCategoryId, setActiveCategoryId] = useState("");
  const [placed, setPlaced] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: menu, isLoading } = useQuery<Menu>({
    queryKey: ["public-menu", token],
    queryFn: () => api.get(`/public/menu?token=${encodeURIComponent(token!)}`),
    enabled: !!token,
    retry: false,
  });

  const placeOrderMutation = useMutation({
    mutationFn: () =>
      api.post(`/public/orders?token=${encodeURIComponent(token!)}`, {
        clientOrderId: crypto.randomUUID(),
        items: Object.entries(cart).map(([menuItemId, quantity]) => ({ menuItemId, quantity })),
      }),
    onSuccess: () => setPlaced(true),
    onError: (e: Error) => setError(e.message),
  });

  function addToCart(menuItemId: string) {
    setCart((prev) => ({ ...prev, [menuItemId]: (prev[menuItemId] ?? 0) + 1 }));
  }
  function removeFromCart(menuItemId: string) {
    setCart((prev) => {
      const next = { ...prev };
      if (next[menuItemId] <= 1) delete next[menuItemId];
      else next[menuItemId] -= 1;
      return next;
    });
  }

  if (isLoading) return <main className="p-6 text-sm text-muted-foreground">Loading menu…</main>;

  if (!menu) {
    return (
      <main className="p-6">
        <p className="text-sm text-destructive">This ordering link is invalid or has expired.</p>
      </main>
    );
  }

  if (placed) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-2 p-6 text-center">
        <h1 className="text-xl font-semibold">Order placed!</h1>
        <p className="text-sm text-muted-foreground">The kitchen has been notified. Thank you.</p>
      </main>
    );
  }

  const itemsById = new Map(menu.items.map((i) => [i.id, i]));
  const visibleItems = menu.items.filter((i) => i.active && (!activeCategoryId || i.categoryId === activeCategoryId));
  const cartTotal = Object.entries(cart).reduce((sum, [id, qty]) => sum + (itemsById.get(id)?.pricePaise ?? 0) * qty, 0);
  const cartCount = Object.values(cart).reduce((s, q) => s + q, 0);

  return (
    <main className="mx-auto max-w-lg p-4 pb-32">
      <h1 className="mb-4 text-xl font-semibold">Order</h1>

      <div className="mb-3 flex flex-wrap gap-2">
        <Button variant={!activeCategoryId ? "default" : "outline"} size="sm" onClick={() => setActiveCategoryId("")}>
          All
        </Button>
        {menu.categories.map((c) => (
          <Button key={c.id} variant={activeCategoryId === c.id ? "default" : "outline"} size="sm" onClick={() => setActiveCategoryId(c.id)}>
            {c.name}
          </Button>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        {visibleItems.map((item) => (
          <div key={item.id} className="flex items-center justify-between rounded-md border border-border bg-card p-3">
            <div>
              <p className="text-sm font-medium">{item.name}</p>
              <p className="text-sm tabular-nums text-muted-foreground">{formatPaise(item.pricePaise)}</p>
            </div>
            <div className="flex items-center gap-2">
              {cart[item.id] ? (
                <>
                  <Button size="sm" variant="outline" onClick={() => removeFromCart(item.id)}>
                    −
                  </Button>
                  <span className="w-5 text-center text-sm">{cart[item.id]}</span>
                </>
              ) : null}
              <Button size="sm" variant="outline" onClick={() => addToCart(item.id)}>
                +
              </Button>
            </div>
          </div>
        ))}
      </div>

      {cartCount > 0 && (
        <div className="fixed inset-x-0 bottom-0 border-t border-border bg-background p-4">
          {error && <p className="mb-2 text-sm text-destructive">{error}</p>}
          <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
            <span className="text-sm tabular-nums">
              {cartCount} item(s) · {formatPaise(cartTotal)}
            </span>
            <Button disabled={placeOrderMutation.isPending} onClick={() => placeOrderMutation.mutate()}>
              Place order
            </Button>
          </div>
        </div>
      )}
    </main>
  );
}
