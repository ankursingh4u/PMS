import type { ResourceConfig } from "../lib/resource-config";

export const floorConfig: ResourceConfig = {
  title: "Floors",
  resourcePath: "/floors",
  columns: [
    { key: "name", label: "Name" },
    { key: "sortOrder", label: "Order" },
    { key: "disabled", label: "Disabled", render: (r) => (r.disabled ? "Yes" : "No") },
  ],
  fields: [
    { key: "name", label: "Name", type: "text", required: true },
    { key: "sortOrder", label: "Sort order", type: "number" },
    { key: "disabled", label: "Disabled", type: "checkbox" },
  ],
};

export const taxRateConfig: ResourceConfig = {
  title: "Tax rates",
  resourcePath: "/tax-rates",
  columns: [
    { key: "name", label: "Name" },
    { key: "ratePercent", label: "Rate %" },
    { key: "hsnSac", label: "HSN/SAC" },
  ],
  fields: [
    { key: "name", label: "Name", type: "text", required: true },
    { key: "ratePercent", label: "Rate %", type: "number", required: true },
    { key: "hsnSac", label: "HSN/SAC", type: "text" },
  ],
};

export const roomTypeConfig: ResourceConfig = {
  title: "Room types",
  resourcePath: "/room-types",
  columns: [
    { key: "name", label: "Name" },
    { key: "code", label: "Code" },
    { key: "basePrice", label: "Base price (paise)" },
    { key: "taxRate", label: "Tax rate", render: (r) => r.taxRate?.name ?? "—" },
  ],
  fields: [
    { key: "name", label: "Name", type: "text", required: true },
    { key: "code", label: "Code", type: "text", required: true },
    { key: "basePrice", label: "Base price (paise)", type: "number", required: true },
    { key: "baseOccupancy", label: "Base occupancy", type: "number" },
    { key: "extraAdultPrice", label: "Extra adult price (paise)", type: "number" },
    { key: "extraBedPrice", label: "Extra bed price (paise)", type: "number" },
    { key: "maxOccupancy", label: "Max occupancy", type: "number" },
    { key: "taxRateId", label: "Tax rate", type: "select-dynamic", optionsFrom: "/tax-rates" },
  ],
};

export const userConfig: ResourceConfig = {
  title: "Users",
  resourcePath: "/users",
  columns: [
    { key: "name", label: "Name" },
    { key: "email", label: "Email" },
    { key: "active", label: "Active", render: (r) => (r.active ? "Yes" : "No") },
    {
      key: "roles",
      label: "Roles",
      render: (r) => r.userRoles?.map((ur: any) => ur.role.name).join(", ") || "—",
    },
  ],
  fields: [
    { key: "name", label: "Name", type: "text", required: true },
    { key: "email", label: "Email", type: "text", required: true },
    { key: "phone", label: "Phone", type: "text" },
    { key: "password", label: "Password (leave blank to keep)", type: "text" },
    { key: "pin", label: "4-digit PIN (leave blank to keep)", type: "text" },
    { key: "active", label: "Active", type: "checkbox" },
    { key: "roleIds", label: "Roles", type: "multiselect-dynamic", optionsFrom: "/roles" },
  ],
  toFormValues: (row) => ({
    name: row.name,
    email: row.email,
    phone: row.phone,
    active: row.active,
    roleIds: (row.userRoles ?? []).map((ur: any) => ur.role.id),
  }),
};

export const roleConfig: ResourceConfig = {
  title: "Roles",
  resourcePath: "/roles",
  columns: [
    { key: "name", label: "Name" },
    { key: "isSystem", label: "System", render: (r) => (r.isSystem ? "Yes" : "No") },
    {
      key: "permissions",
      label: "Permissions",
      render: (r) => r.rolePermissions?.map((rp: any) => rp.permission.key).join(", ") || "—",
    },
  ],
  fields: [
    { key: "name", label: "Name", type: "text", required: true },
    {
      key: "permissionKeys",
      label: "Permissions",
      type: "multiselect-dynamic",
      optionsFrom: "/permissions",
      optionValueKey: "key",
      optionLabelKey: "label",
    },
  ],
  toFormValues: (row) => ({
    name: row.name,
    permissionKeys: (row.rolePermissions ?? []).map((rp: any) => rp.permission.key),
  }),
};

export const roomConfig: ResourceConfig = {
  title: "Rooms",
  resourcePath: "/rooms",
  columns: [
    { key: "roomNumber", label: "Room #" },
    { key: "roomType", label: "Type", render: (r) => r.roomType?.name ?? "" },
    { key: "floor", label: "Floor", render: (r) => r.floor?.name ?? "—" },
    { key: "housekeepingStatus", label: "Status" },
  ],
  fields: [
    { key: "roomNumber", label: "Room #", type: "text", required: true },
    { key: "roomTypeId", label: "Room type", type: "select-dynamic", optionsFrom: "/room-types", required: true },
    { key: "floorId", label: "Floor", type: "select-dynamic", optionsFrom: "/floors" },
    {
      key: "housekeepingStatus",
      label: "Status",
      type: "select",
      options: [
        { value: "vacant_clean", label: "Vacant, clean" },
        { value: "vacant_dirty", label: "Vacant, dirty" },
        { value: "occupied", label: "Occupied" },
        { value: "out_of_order", label: "Out of order" },
      ],
    },
  ],
};
