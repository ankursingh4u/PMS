import { useQuery } from "@tanstack/react-query";
import { api } from "./api-client";
import type { FieldConfig } from "./resource-config";

export function DynamicSelectField({
  field,
  value,
  onChange,
}: {
  field: FieldConfig;
  value: string;
  onChange: (value: string) => void;
}) {
  const { data } = useQuery({
    queryKey: ["resource", field.optionsFrom],
    queryFn: () => api.get(field.optionsFrom!),
    enabled: !!field.optionsFrom,
  });

  const labelKey = field.optionLabelKey ?? "name";

  return (
    <select
      className="rounded-md border border-input bg-background p-2"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      required={field.required}
    >
      <option value="">Select...</option>
      {(data ?? []).map((row: any) => (
        <option key={row.id} value={row.id}>
          {row[labelKey]}
        </option>
      ))}
    </select>
  );
}
