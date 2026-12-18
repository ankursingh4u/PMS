import type { ReactNode } from "react";

export interface FieldOption {
  value: string;
  label: string;
}

export interface FieldConfig {
  key: string;
  label: string;
  type: "text" | "number" | "checkbox" | "select" | "select-dynamic" | "multiselect-dynamic";
  required?: boolean;
  options?: FieldOption[];
  /** For "select-dynamic"/"multiselect-dynamic": another resource path to fetch options from. */
  optionsFrom?: string;
  /** Field on each option row to use as its label (defaults to "name"). */
  optionLabelKey?: string;
  /** Field on each option row to use as its value (defaults to "id"). */
  optionValueKey?: string;
}

export interface ColumnConfig {
  key: string;
  label: string;
  render?: (row: any) => ReactNode;
}

export interface ResourceConfig {
  title: string;
  resourcePath: string;
  columns: ColumnConfig[];
  fields: FieldConfig[];
  /** Maps a fetched row (which may nest relations) into flat initial form values for editing. */
  toFormValues?: (row: any) => Record<string, any>;
  /** Hide the Delete action — for resources with no safe delete endpoint (e.g. referenced elsewhere). */
  hideDelete?: boolean;
}
