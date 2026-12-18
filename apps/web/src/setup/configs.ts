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

/**
 * ID capture at creation time happens in the check-in flow's own form (see
 * routes/check-in-page.tsx), not here. This screen is for ongoing guest
 * management (search/edit contact details) and deliberately excludes
 * idNumber from its editable fields: the API always returns it masked
 * (last 4 digits only), so pre-filling an edit form with that masked value
 * and saving unchanged would overwrite the real ID with dots. idType/idNumber
 * are shown as read-only display columns, never as form inputs.
 */
export const guestConfig: ResourceConfig = {
  title: "Guests",
  resourcePath: "/guests",
  hideDelete: true,
  columns: [
    { key: "name", label: "Name" },
    { key: "phone", label: "Phone" },
    { key: "email", label: "Email" },
    { key: "idType", label: "ID type", render: (r) => r.idType ?? "—" },
    { key: "idNumber", label: "ID number", render: (r) => r.idNumber ?? "—" },
  ],
  fields: [
    { key: "name", label: "Name", type: "text", required: true },
    { key: "phone", label: "Phone", type: "text" },
    { key: "email", label: "Email", type: "text" },
    { key: "nationality", label: "Nationality", type: "text" },
    { key: "address", label: "Address", type: "text" },
  ],
  toFormValues: (row) => ({
    name: row.name,
    phone: row.phone,
    email: row.email,
    nationality: row.nationality,
    address: row.address,
  }),
};

export const outletConfig: ResourceConfig = {
  title: "Outlets",
  resourcePath: "/outlets",
  columns: [
    { key: "name", label: "Name" },
    { key: "code", label: "Code" },
    { key: "active", label: "Active", render: (r) => (r.active ? "Yes" : "No") },
  ],
  fields: [
    { key: "name", label: "Name", type: "text", required: true },
    { key: "code", label: "Code", type: "text", required: true },
    { key: "taxRateId", label: "Default tax rate", type: "select-dynamic", optionsFrom: "/tax-rates" },
    { key: "active", label: "Active", type: "checkbox" },
  ],
};

export const diningTableConfig: ResourceConfig = {
  title: "Tables",
  resourcePath: "/tables",
  columns: [
    { key: "label", label: "Label" },
    { key: "outlet", label: "Outlet", render: (r) => r.outlet?.name ?? "—" },
    { key: "seats", label: "Seats" },
    { key: "active", label: "Active", render: (r) => (r.active ? "Yes" : "No") },
  ],
  fields: [
    { key: "outletId", label: "Outlet", type: "select-dynamic", optionsFrom: "/outlets", required: true },
    { key: "label", label: "Label", type: "text", required: true },
    { key: "seats", label: "Seats", type: "number" },
    { key: "active", label: "Active", type: "checkbox" },
  ],
};

export const menuCategoryConfig: ResourceConfig = {
  title: "Menu categories",
  resourcePath: "/menu/categories",
  columns: [
    { key: "name", label: "Name" },
    { key: "outlet", label: "Outlet", render: (r) => r.outlet?.name ?? "—" },
    { key: "sortOrder", label: "Order" },
  ],
  fields: [
    { key: "outletId", label: "Outlet", type: "select-dynamic", optionsFrom: "/outlets", required: true },
    { key: "name", label: "Name", type: "text", required: true },
    { key: "sortOrder", label: "Sort order", type: "number" },
  ],
};

export const storeConfig: ResourceConfig = {
  title: "Stores",
  resourcePath: "/stores",
  columns: [
    { key: "name", label: "Name" },
    { key: "type", label: "Type" },
  ],
  fields: [
    { key: "name", label: "Name", type: "text", required: true },
    {
      key: "type",
      label: "Type",
      type: "select",
      required: true,
      options: [
        { value: "main", label: "Main" },
        { value: "kitchen", label: "Kitchen" },
        { value: "bar", label: "Bar" },
        { value: "housekeeping", label: "Housekeeping" },
      ],
    },
  ],
};

export const itemConfig: ResourceConfig = {
  title: "Items",
  resourcePath: "/items",
  columns: [
    { key: "name", label: "Name" },
    { key: "unit", label: "Unit" },
    { key: "category", label: "Category" },
    { key: "active", label: "Active", render: (r) => (r.active ? "Yes" : "No") },
  ],
  fields: [
    { key: "name", label: "Name", type: "text", required: true },
    { key: "unit", label: "Unit (e.g. kg, piece)", type: "text", required: true },
    { key: "category", label: "Category", type: "text" },
    { key: "defaultStoreId", label: "Default store", type: "select-dynamic", optionsFrom: "/stores" },
    { key: "active", label: "Active", type: "checkbox" },
  ],
};

export const vendorConfig: ResourceConfig = {
  title: "Vendors",
  resourcePath: "/vendors",
  columns: [
    { key: "name", label: "Name" },
    { key: "phone", label: "Phone" },
    { key: "email", label: "Email" },
    { key: "gstin", label: "GSTIN" },
  ],
  fields: [
    { key: "name", label: "Name", type: "text", required: true },
    { key: "phone", label: "Phone", type: "text" },
    { key: "email", label: "Email", type: "text" },
    { key: "gstin", label: "GSTIN", type: "text" },
  ],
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
