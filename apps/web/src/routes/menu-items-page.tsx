import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@hotel-suite/ui";
import { formatPaise } from "@hotel-suite/shared";
import { api } from "../lib/api-client";

interface Outlet {
  id: string;
  name: string;
}
interface MenuCategory {
  id: string;
  outletId: string;
  name: string;
}
interface TaxRate {
  id: string;
  name: string;
}
interface Modifier {
  id?: string;
  name: string;
  priceDeltaPaise: number;
}
interface ModifierGroup {
  id?: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  modifiers: Modifier[];
}
interface MenuItem {
  id: string;
  outletId: string;
  categoryId: string;
  name: string;
  pricePaise: number;
  taxRateId: string | null;
  station: "kitchen" | "bar" | "other";
  active: boolean;
  modifierGroups: ModifierGroup[];
}
interface StoreItem {
  id: string;
  name: string;
  unit: string;
}
interface RecipeLineRow {
  itemId: string;
  quantityPerServing: number;
}

interface FormState {
  categoryId: string;
  name: string;
  pricePaise: number;
  taxRateId: string;
  station: MenuItem["station"];
  active: boolean;
  modifierGroups: ModifierGroup[];
}

const EMPTY_FORM: FormState = {
  categoryId: "",
  name: "",
  pricePaise: 0,
  taxRateId: "",
  station: "kitchen",
  active: true,
  modifierGroups: [],
};

export function MenuItemsPage() {
  const queryClient = useQueryClient();
  const { data: outlets } = useQuery<Outlet[]>({ queryKey: ["resource", "/outlets"], queryFn: () => api.get("/outlets") });
  const [outletId, setOutletId] = useState("");

  const { data: categories } = useQuery<MenuCategory[]>({
    queryKey: ["resource", "/menu/categories", outletId],
    queryFn: () => api.get(`/menu/categories?outletId=${outletId}`),
    enabled: !!outletId,
  });
  const { data: taxRates } = useQuery<TaxRate[]>({ queryKey: ["resource", "/tax-rates"], queryFn: () => api.get("/tax-rates") });
  const { data: storeItems } = useQuery<StoreItem[]>({ queryKey: ["resource", "/items"], queryFn: () => api.get("/items") });

  const itemsQueryKey = ["resource", "/menu/items", outletId];
  const { data: items, isLoading } = useQuery<MenuItem[]>({
    queryKey: itemsQueryKey,
    queryFn: () => api.get(`/menu/items?outletId=${outletId}`),
    enabled: !!outletId,
  });

  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [recipeLines, setRecipeLines] = useState<RecipeLineRow[]>([]);
  const [recipeError, setRecipeError] = useState<string | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: itemsQueryKey });

  const recipeMutation = useMutation({
    mutationFn: () =>
      api.patch(`/menu-items/${editingId}/recipe`, {
        lines: recipeLines.filter((l) => l.itemId).map((l) => ({ itemId: l.itemId, quantityPerServing: Number(l.quantityPerServing) })),
      }),
    onError: (e: Error) => setRecipeError(e.message),
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const body = { ...form, outletId, pricePaise: Number(form.pricePaise), taxRateId: form.taxRateId || undefined };
      return editingId ? api.patch(`/menu/items/${editingId}`, body) : api.post("/menu/items", body);
    },
    onSuccess: () => {
      invalidate();
      closeForm();
    },
    onError: (e: Error) => setFormError(e.message),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/menu/items/${id}`),
    onSuccess: invalidate,
  });

  function openCreate() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, categoryId: categories?.[0]?.id ?? "" });
    setFormError(null);
    setRecipeLines([]);
    setRecipeError(null);
    setShowForm(true);
  }

  async function openEdit(item: MenuItem) {
    setEditingId(item.id);
    setForm({
      categoryId: item.categoryId,
      name: item.name,
      pricePaise: item.pricePaise,
      taxRateId: item.taxRateId ?? "",
      station: item.station,
      active: item.active,
      modifierGroups: item.modifierGroups.map((g) => ({
        name: g.name,
        minSelect: g.minSelect,
        maxSelect: g.maxSelect,
        modifiers: g.modifiers.map((m) => ({ name: m.name, priceDeltaPaise: m.priceDeltaPaise })),
      })),
    });
    setFormError(null);
    setRecipeError(null);
    setShowForm(true);
    const existing = await api.get(`/menu-items/${item.id}/recipe`);
    setRecipeLines(existing.map((l: any) => ({ itemId: l.itemId, quantityPerServing: Number(l.quantityPerServing) })));
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setRecipeLines([]);
    setRecipeError(null);
  }

  function addRecipeLine() {
    setRecipeLines((prev) => [...prev, { itemId: "", quantityPerServing: 0 }]);
  }
  function updateRecipeLine(index: number, patch: Partial<RecipeLineRow>) {
    setRecipeLines((prev) => prev.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  }
  function removeRecipeLine(index: number) {
    setRecipeLines((prev) => prev.filter((_, i) => i !== index));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    saveMutation.mutate();
  }

  function addGroup() {
    setForm((f) => ({ ...f, modifierGroups: [...f.modifierGroups, { name: "", minSelect: 0, maxSelect: 1, modifiers: [] }] }));
  }
  function removeGroup(index: number) {
    setForm((f) => ({ ...f, modifierGroups: f.modifierGroups.filter((_, i) => i !== index) }));
  }
  function updateGroup(index: number, patch: Partial<ModifierGroup>) {
    setForm((f) => ({
      ...f,
      modifierGroups: f.modifierGroups.map((g, i) => (i === index ? { ...g, ...patch } : g)),
    }));
  }
  function addModifier(groupIndex: number) {
    updateGroup(groupIndex, {
      modifiers: [...form.modifierGroups[groupIndex].modifiers, { name: "", priceDeltaPaise: 0 }],
    });
  }
  function removeModifier(groupIndex: number, modIndex: number) {
    updateGroup(groupIndex, {
      modifiers: form.modifierGroups[groupIndex].modifiers.filter((_, i) => i !== modIndex),
    });
  }
  function updateModifier(groupIndex: number, modIndex: number, patch: Partial<Modifier>) {
    updateGroup(groupIndex, {
      modifiers: form.modifierGroups[groupIndex].modifiers.map((m, i) => (i === modIndex ? { ...m, ...patch } : m)),
    });
  }

  return (
    <div className="p-4 sm:p-8">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Menu items</h1>
        <Button onClick={openCreate} disabled={!outletId}>
          New
        </Button>
      </div>

      <label className="mb-4 flex max-w-xs flex-col gap-1 text-sm">
        <span className="text-muted-foreground">Outlet</span>
        <select
          className="rounded-md border border-input bg-background p-2"
          value={outletId}
          onChange={(e) => setOutletId(e.target.value)}
        >
          <option value="">Select...</option>
          {(outlets ?? []).map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </label>

      {showForm && (
        <form onSubmit={handleSubmit} className="mb-6 flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-muted-foreground">Name</span>
              <input
                className="rounded-md border border-input bg-background p-2"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                required
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-muted-foreground">Category</span>
              <select
                className="rounded-md border border-input bg-background p-2"
                value={form.categoryId}
                onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
                required
              >
                <option value="">Select...</option>
                {(categories ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-muted-foreground">Price (paise)</span>
              <input
                type="number"
                className="rounded-md border border-input bg-background p-2"
                value={form.pricePaise}
                onChange={(e) => setForm((f) => ({ ...f, pricePaise: Number(e.target.value) }))}
                required
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-muted-foreground">Tax rate</span>
              <select
                className="rounded-md border border-input bg-background p-2"
                value={form.taxRateId}
                onChange={(e) => setForm((f) => ({ ...f, taxRateId: e.target.value }))}
              >
                <option value="">Outlet default</option>
                {(taxRates ?? []).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-muted-foreground">Station (printer routing)</span>
              <select
                className="rounded-md border border-input bg-background p-2"
                value={form.station}
                onChange={(e) => setForm((f) => ({ ...f, station: e.target.value as MenuItem["station"] }))}
              >
                <option value="kitchen">Kitchen</option>
                <option value="bar">Bar</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
              />
              <span className="text-muted-foreground">Active</span>
            </label>
          </div>

          <div className="flex flex-col gap-2 rounded-md border border-border p-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Modifier groups</span>
              <Button type="button" variant="outline" size="sm" onClick={addGroup}>
                Add group
              </Button>
            </div>
            {form.modifierGroups.map((group, gi) => (
              <div key={gi} className="flex flex-col gap-2 rounded-md border border-border p-2">
                <div className="flex items-center gap-2">
                  <input
                    className="flex-1 rounded-md border border-input bg-background p-1 text-sm"
                    placeholder="Group name (e.g. Size)"
                    value={group.name}
                    onChange={(e) => updateGroup(gi, { name: e.target.value })}
                  />
                  <Button type="button" variant="ghost" size="sm" onClick={() => removeGroup(gi)}>
                    Remove
                  </Button>
                </div>
                {group.modifiers.map((mod, mi) => (
                  <div key={mi} className="ml-4 flex items-center gap-2">
                    <input
                      className="flex-1 rounded-md border border-input bg-background p-1 text-sm"
                      placeholder="Modifier name (e.g. Large)"
                      value={mod.name}
                      onChange={(e) => updateModifier(gi, mi, { name: e.target.value })}
                    />
                    <input
                      type="number"
                      className="w-28 rounded-md border border-input bg-background p-1 text-sm"
                      placeholder="+paise"
                      value={mod.priceDeltaPaise}
                      onChange={(e) => updateModifier(gi, mi, { priceDeltaPaise: Number(e.target.value) })}
                    />
                    <Button type="button" variant="ghost" size="sm" onClick={() => removeModifier(gi, mi)}>
                      ×
                    </Button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={() => addModifier(gi)}>
                  Add modifier
                </Button>
              </div>
            ))}
          </div>

          {editingId && (
            <div className="flex flex-col gap-2 rounded-md border border-border p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Recipe (ingredients consumed per serving)</span>
                <Button type="button" variant="outline" size="sm" onClick={addRecipeLine}>
                  Add ingredient
                </Button>
              </div>
              {recipeLines.map((line, i) => (
                <div key={i} className="flex items-center gap-2">
                  <select
                    className="flex-1 rounded-md border border-input bg-background p-1 text-sm"
                    value={line.itemId}
                    onChange={(e) => updateRecipeLine(i, { itemId: e.target.value })}
                  >
                    <option value="">Ingredient...</option>
                    {(storeItems ?? []).map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.name} ({it.unit})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.001"
                    className="w-28 rounded-md border border-input bg-background p-1 text-sm"
                    placeholder="Qty/serving"
                    value={line.quantityPerServing}
                    onChange={(e) => updateRecipeLine(i, { quantityPerServing: Number(e.target.value) })}
                  />
                  <Button type="button" variant="ghost" size="sm" onClick={() => removeRecipeLine(i)}>
                    ×
                  </Button>
                </div>
              ))}
              {recipeError && <p className="text-sm text-destructive">{recipeError}</p>}
              <Button type="button" variant="outline" size="sm" disabled={recipeMutation.isPending} onClick={() => recipeMutation.mutate()}>
                Save recipe
              </Button>
            </div>
          )}

          {formError && <p className="text-sm text-destructive">{formError}</p>}

          <div className="flex gap-2">
            <Button type="submit" disabled={saveMutation.isPending}>
              {editingId ? "Save" : "Create"}
            </Button>
            <Button type="button" variant="outline" onClick={closeForm}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}

      {items && (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-secondary text-secondary-foreground">
              <tr>
                <th className="p-2 font-medium">Name</th>
                <th className="p-2 font-medium">Price</th>
                <th className="p-2 font-medium">Station</th>
                <th className="p-2 font-medium">Active</th>
                <th className="p-2" />
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-t border-border">
                  <td className="p-2">{item.name}</td>
                  <td className="p-2 tabular-nums">{formatPaise(item.pricePaise)}</td>
                  <td className="p-2">{item.station}</td>
                  <td className="p-2">{item.active ? "Yes" : "No"}</td>
                  <td className="whitespace-nowrap p-2 text-right">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(item)}>
                      Edit
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => removeMutation.mutate(item.id)}>
                      Delete
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
