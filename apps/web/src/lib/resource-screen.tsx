import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { Button, fadeInUp } from "@hotel-suite/ui";
import { api } from "./api-client";
import type { ResourceConfig } from "./resource-config";
import { DynamicSelectField } from "./dynamic-select-field";
import { MultiSelectField } from "./multi-select-field";

/**
 * Config-driven CRUD screen — one component reused for Rooms, Room types,
 * Floors and Tax rates, mirroring Kamra's RoomsSetup.tsx pattern instead of a
 * bespoke screen per entity (docs/spec.md: "Full but minimal").
 */
export function ResourceScreen({ config }: { config: ResourceConfig }) {
  const queryClient = useQueryClient();
  const queryKey = ["resource", config.resourcePath];
  const { data, isLoading, error } = useQuery({
    queryKey,
    queryFn: () => api.get(config.resourcePath),
  });

  const [editing, setEditing] = useState<any | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey });

  const createMutation = useMutation({
    mutationFn: (values: Record<string, any>) => api.post(config.resourcePath, values),
    onSuccess: () => {
      invalidate();
      closeForm();
    },
    onError: (e: Error) => setFormError(e.message),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: Record<string, any> }) =>
      api.patch(`${config.resourcePath}/${id}`, values),
    onSuccess: () => {
      invalidate();
      closeForm();
    },
    onError: (e: Error) => setFormError(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`${config.resourcePath}/${id}`),
    onSuccess: invalidate,
  });

  function openCreate() {
    setEditing(null);
    setFormValues({});
    setFormError(null);
    setShowForm(true);
  }

  function openEdit(row: any) {
    setEditing(row);
    setFormValues(config.toFormValues ? config.toFormValues(row) : row);
    setFormError(null);
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setFormValues({});
    setFormError(null);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (editing) {
      updateMutation.mutate({ id: editing.id, values: formValues });
    } else {
      createMutation.mutate(formValues);
    }
  }

  function updateField(key: string, value: any) {
    setFormValues((prev) => ({ ...prev, [key]: value }));
  }

  const saving = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="p-4 sm:p-8">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">{config.title}</h1>
        <Button onClick={openCreate}>New</Button>
      </div>

      {showForm && (
        <motion.form
          initial={fadeInUp.initial}
          animate={fadeInUp.animate}
          transition={fadeInUp.transition}
          onSubmit={handleSubmit}
          className="mb-6 grid gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-2"
        >
          {config.fields.map((field) => (
            <label key={field.key} className="flex flex-col gap-1 text-sm">
              <span className="text-muted-foreground">{field.label}</span>
              {field.type === "checkbox" ? (
                <input
                  type="checkbox"
                  checked={!!formValues[field.key]}
                  onChange={(e) => updateField(field.key, e.target.checked)}
                />
              ) : field.type === "select" ? (
                <select
                  className="rounded-md border border-input bg-background p-2"
                  value={formValues[field.key] ?? ""}
                  onChange={(e) => updateField(field.key, e.target.value)}
                  required={field.required}
                >
                  <option value="">Select...</option>
                  {field.options?.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              ) : field.type === "select-dynamic" ? (
                <DynamicSelectField
                  field={field}
                  value={formValues[field.key]}
                  onChange={(value) => updateField(field.key, value)}
                />
              ) : field.type === "multiselect-dynamic" ? (
                <MultiSelectField
                  field={field}
                  value={formValues[field.key]}
                  onChange={(value) => updateField(field.key, value)}
                />
              ) : (
                <input
                  type={field.type}
                  className="rounded-md border border-input bg-background p-2"
                  value={formValues[field.key] ?? ""}
                  onChange={(e) =>
                    updateField(field.key, field.type === "number" ? Number(e.target.value) : e.target.value)
                  }
                  required={field.required}
                />
              )}
            </label>
          ))}

          {formError && <p className="text-sm text-destructive sm:col-span-2">{formError}</p>}

          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" disabled={saving}>
              {editing ? "Save" : "Create"}
            </Button>
            <Button type="button" variant="outline" onClick={closeForm}>
              Cancel
            </Button>
          </div>
        </motion.form>
      )}

      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {error && <p className="text-sm text-destructive">{(error as Error).message}</p>}

      {data && (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-secondary text-secondary-foreground">
              <tr>
                {config.columns.map((col) => (
                  <th key={col.key} className="p-2 font-medium">
                    {col.label}
                  </th>
                ))}
                <th className="p-2" />
              </tr>
            </thead>
            <tbody>
              {data.map((row: any) => (
                <tr key={row.id} className="border-t border-border">
                  {config.columns.map((col) => (
                    <td key={col.key} className="p-2">
                      {col.render ? col.render(row) : String(row[col.key] ?? "")}
                    </td>
                  ))}
                  <td className="whitespace-nowrap p-2 text-right">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(row)}>
                      Edit
                    </Button>
                    {!config.hideDelete && (
                      <Button variant="ghost" size="sm" onClick={() => deleteMutation.mutate(row.id)}>
                        Delete
                      </Button>
                    )}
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
