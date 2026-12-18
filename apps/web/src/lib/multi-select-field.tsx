import { useQuery } from "@tanstack/react-query";
import { api } from "./api-client";
import type { FieldConfig } from "./resource-config";

export function MultiSelectField({
  field,
  value,
  onChange,
}: {
  field: FieldConfig;
  value: string[] | undefined;
  onChange: (value: string[]) => void;
}) {
  const { data } = useQuery({
    queryKey: ["resource", field.optionsFrom],
    queryFn: () => api.get(field.optionsFrom!),
    enabled: !!field.optionsFrom,
  });

  const labelKey = field.optionLabelKey ?? "name";
  const valueKey = field.optionValueKey ?? "id";
  const selected = new Set(value ?? []);

  function toggle(optionValue: string) {
    const next = new Set(selected);
    if (next.has(optionValue)) next.delete(optionValue);
    else next.add(optionValue);
    onChange(Array.from(next));
  }

  return (
    <div className="flex flex-col gap-1 rounded-md border border-input p-2">
      {(data ?? []).map((row: any) => (
        <label key={row[valueKey]} className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={selected.has(row[valueKey])}
            onChange={() => toggle(row[valueKey])}
          />
          {row[labelKey]}
        </label>
      ))}
    </div>
  );
}
