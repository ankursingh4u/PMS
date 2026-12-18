/**
 * Runs as the migrator role (DATABASE_URL), never through TenantPrismaService —
 * this is a standalone script, not an API request, so it writes both test
 * hotels' fixtures directly. Creates the permission catalog and two hotels
 * (sunrise, moonlight) used to verify tenant isolation end-to-end.
 */
import { PrismaClient } from "../generated/index.js";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const PERMISSIONS = [
  { key: "floor.manage", label: "Manage floors", module: "setup" },
  { key: "tax_rate.manage", label: "Manage tax rates", module: "setup" },
  { key: "room_type.manage", label: "Manage room types", module: "setup" },
  { key: "room.manage", label: "Manage rooms", module: "setup" },
  { key: "user.manage", label: "Manage users", module: "setup" },
  { key: "role.manage", label: "Manage roles", module: "setup" },
  { key: "guest.manage", label: "Manage guests", module: "reception" },
  { key: "guest.view_full_id", label: "View full guest ID numbers", module: "reception" },
  { key: "reservation.manage", label: "Manage reservations and check-in/out", module: "reception" },
  { key: "folio.manage", label: "Manage folios, payments and refunds", module: "reception" },
  { key: "invoice.issue", label: "Issue GST invoices", module: "reception" },
  { key: "outlet.manage", label: "Manage outlets and dining tables", module: "restaurant" },
  { key: "menu.manage", label: "Manage menu categories, items and modifiers", module: "restaurant" },
  { key: "pos.operate", label: "Operate the POS and captain app", module: "restaurant" },
  { key: "pos.void", label: "Void order items and bills", module: "restaurant" },
  { key: "kitchen.view", label: "View the kitchen display", module: "restaurant" },
  { key: "printer.manage", label: "Manage printers and printer routes", module: "restaurant" },
  { key: "item.manage", label: "Manage items", module: "store" },
  { key: "store.manage", label: "Manage stores", module: "store" },
  { key: "vendor.manage", label: "Manage vendors", module: "store" },
  { key: "purchase.manage", label: "Manage purchase orders and goods receipts", module: "store" },
  { key: "stock.manage", label: "Manage stock issues, wastage and recipes", module: "store" },
  { key: "accounts.manage", label: "Manage vendor bills, payments and cashier shifts", module: "accounts" },
  { key: "night_audit.run", label: "Run night audit", module: "accounts" },
  { key: "reports.view", label: "View GST, P&L and dashboard reports", module: "accounts" },
];

const SYSTEM_ROLES: { name: string; isSystem: boolean; permissionKeys: string[] }[] = [
  { name: "Owner", isSystem: true, permissionKeys: PERMISSIONS.map((p) => p.key) },
  { name: "Front Desk", isSystem: true, permissionKeys: [] },
  { name: "Cashier", isSystem: true, permissionKeys: ["accounts.manage", "pos.operate"] },
  { name: "Captain", isSystem: true, permissionKeys: ["pos.operate", "kitchen.view"] },
];

interface HotelSeed {
  name: string;
  subdomain: string;
  gstin: string;
  stateCode: string;
  invoicePrefix: string;
  owner: { name: string; email: string; password: string };
  captain: { name: string; pin: string };
  floors: string[];
  taxRates: { name: string; ratePercent: number; hsnSac: string }[];
  roomTypes: { name: string; code: string; basePrice: number }[];
  outlet: { name: string; code: string };
  /** Distinct per hotel so both hotels' virtual printers could run concurrently without a port clash. */
  printerPorts: { kitchen: number; bar: number };
}

const HOTELS: HotelSeed[] = [
  {
    name: "Sunrise Hotel",
    subdomain: "sunrise",
    gstin: "27AAAAA0000A1Z5",
    stateCode: "27",
    invoicePrefix: "SUN",
    owner: { name: "Asha Rao", email: "owner@sunrise.test", password: "password123" },
    captain: { name: "Vikram", pin: "1234" },
    floors: ["Ground", "First", "Second"],
    taxRates: [{ name: "GST 12%", ratePercent: 12, hsnSac: "996311" }],
    roomTypes: [{ name: "Deluxe", code: "DLX", basePrice: 350000 }],
    outlet: { name: "Sunrise Restaurant", code: "REST" },
    printerPorts: { kitchen: 9101, bar: 9102 },
  },
  {
    name: "Moonlight Hotel",
    subdomain: "moonlight",
    gstin: "29BBBBB1111B2Z6",
    stateCode: "29",
    invoicePrefix: "MON",
    owner: { name: "Kiran Shah", email: "owner@moonlight.test", password: "password123" },
    captain: { name: "Rahul", pin: "4321" },
    floors: ["Ground", "First"],
    taxRates: [{ name: "GST 18%", ratePercent: 18, hsnSac: "996311" }],
    roomTypes: [{ name: "Standard", code: "STD", basePrice: 250000 }],
    outlet: { name: "Moonlight Restaurant", code: "REST" },
    printerPorts: { kitchen: 9201, bar: 9202 },
  },
];

async function main() {
  console.log("Seeding permission catalog...");
  const permissionByKey = new Map<string, string>();
  for (const perm of PERMISSIONS) {
    const row = await prisma.permission.upsert({
      where: { key: perm.key },
      update: { label: perm.label, module: perm.module },
      create: perm,
    });
    permissionByKey.set(perm.key, row.id);
  }

  for (const hotelSeed of HOTELS) {
    console.log(`Seeding ${hotelSeed.name} (${hotelSeed.subdomain})...`);

    const hotel = await prisma.hotel.upsert({
      where: { subdomain: hotelSeed.subdomain },
      update: {
        gstin: hotelSeed.gstin,
        stateCode: hotelSeed.stateCode,
        invoicePrefix: hotelSeed.invoicePrefix,
      },
      create: {
        name: hotelSeed.name,
        subdomain: hotelSeed.subdomain,
        gstin: hotelSeed.gstin,
        stateCode: hotelSeed.stateCode,
        invoicePrefix: hotelSeed.invoicePrefix,
      },
    });

    const roleByName = new Map<string, string>();
    for (const roleSeed of SYSTEM_ROLES) {
      const role = await prisma.role.upsert({
        where: { hotelId_name: { hotelId: hotel.id, name: roleSeed.name } },
        update: {},
        create: { hotelId: hotel.id, name: roleSeed.name, isSystem: roleSeed.isSystem },
      });
      roleByName.set(roleSeed.name, role.id);

      for (const key of roleSeed.permissionKeys) {
        const permissionId = permissionByKey.get(key);
        if (!permissionId) continue;
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId } },
          update: {},
          create: { hotelId: hotel.id, roleId: role.id, permissionId },
        });
      }
    }

    const ownerUser = await prisma.user.upsert({
      where: { hotelId_email: { hotelId: hotel.id, email: hotelSeed.owner.email } },
      update: {},
      create: {
        hotelId: hotel.id,
        name: hotelSeed.owner.name,
        email: hotelSeed.owner.email,
        passwordHash: await bcrypt.hash(hotelSeed.owner.password, 10),
      },
    });
    const ownerRoleId = roleByName.get("Owner")!;
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: ownerUser.id, roleId: ownerRoleId } },
      update: {},
      create: { hotelId: hotel.id, userId: ownerUser.id, roleId: ownerRoleId },
    });

    const captainEmail = `${hotelSeed.captain.name.toLowerCase()}@${hotelSeed.subdomain}.test`;
    const captainUser = await prisma.user.upsert({
      where: { hotelId_email: { hotelId: hotel.id, email: captainEmail } },
      update: {},
      create: {
        hotelId: hotel.id,
        name: hotelSeed.captain.name,
        email: captainEmail,
        pinHash: await bcrypt.hash(hotelSeed.captain.pin, 10),
      },
    });
    const captainRoleId = roleByName.get("Captain")!;
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: captainUser.id, roleId: captainRoleId } },
      update: {},
      create: { hotelId: hotel.id, userId: captainUser.id, roleId: captainRoleId },
    });

    const REASON_CODES = [
      { code: "GUEST_REQUEST", label: "Guest request", module: "folio" },
      { code: "BILLING_ERROR", label: "Billing error", module: "folio" },
      { code: "GOODWILL", label: "Goodwill gesture", module: "folio" },
      { code: "DUPLICATE_CHARGE", label: "Duplicate charge", module: "folio" },
    ];
    for (const rc of REASON_CODES) {
      await prisma.reasonCode.upsert({
        where: { hotelId_code: { hotelId: hotel.id, code: rc.code } },
        update: {},
        create: { hotelId: hotel.id, code: rc.code, label: rc.label, module: rc.module },
      });
    }

    const CHART_OF_ACCOUNTS = [
      { code: "1000", name: "Cash", type: "asset" },
      { code: "1010", name: "Bank", type: "asset" },
      { code: "1100", name: "Accounts Receivable", type: "asset" },
      { code: "1200", name: "Inventory Asset", type: "asset" },
      { code: "2000", name: "Accounts Payable", type: "liability" },
      { code: "4000", name: "Room Revenue", type: "revenue" },
      { code: "4100", name: "F&B Revenue", type: "revenue" },
      { code: "4200", name: "Other Revenue", type: "revenue" },
      { code: "2100", name: "GST Output CGST", type: "liability" },
      { code: "2110", name: "GST Output SGST", type: "liability" },
      { code: "2120", name: "GST Output IGST", type: "liability" },
      { code: "5000", name: "COGS (Food Cost)", type: "expense" },
      { code: "5100", name: "Wastage Expense", type: "expense" },
      { code: "5200", name: "Cash Short/Over", type: "expense" },
    ];
    for (const acc of CHART_OF_ACCOUNTS) {
      await prisma.account.upsert({
        where: { hotelId_code: { hotelId: hotel.id, code: acc.code } },
        update: {},
        create: { hotelId: hotel.id, code: acc.code, name: acc.name, type: acc.type as any },
      });
    }

    await prisma.businessDay.upsert({
      where: { hotelId_date: { hotelId: hotel.id, date: new Date(new Date().toISOString().slice(0, 10)) } },
      update: {},
      create: { hotelId: hotel.id, date: new Date(new Date().toISOString().slice(0, 10)) },
    });

    const floorIds: string[] = [];
    for (const [index, floorName] of hotelSeed.floors.entries()) {
      const floor = await prisma.floor.upsert({
        where: { hotelId_name: { hotelId: hotel.id, name: floorName } },
        update: {},
        create: { hotelId: hotel.id, name: floorName, sortOrder: index },
      });
      floorIds.push(floor.id);
    }

    const taxRateIds: string[] = [];
    for (const tax of hotelSeed.taxRates) {
      const taxRate = await prisma.taxRate.upsert({
        where: { hotelId_name: { hotelId: hotel.id, name: tax.name } },
        update: {},
        create: { hotelId: hotel.id, name: tax.name, ratePercent: tax.ratePercent, hsnSac: tax.hsnSac },
      });
      taxRateIds.push(taxRate.id);
    }

    for (const rt of hotelSeed.roomTypes) {
      const roomType = await prisma.roomType.upsert({
        where: { hotelId_code: { hotelId: hotel.id, code: rt.code } },
        update: {},
        create: {
          hotelId: hotel.id,
          name: rt.name,
          code: rt.code,
          basePrice: rt.basePrice,
          taxRateId: taxRateIds[0],
        },
      });

      for (let i = 1; i <= 3; i++) {
        const roomNumber = `${100 + i}`;
        await prisma.room.upsert({
          where: { hotelId_roomNumber: { hotelId: hotel.id, roomNumber } },
          update: {},
          create: {
            hotelId: hotel.id,
            roomNumber,
            roomTypeId: roomType.id,
            floorId: floorIds[0],
          },
        });
      }
    }

    const outlet = await prisma.outlet.upsert({
      where: { hotelId_code: { hotelId: hotel.id, code: hotelSeed.outlet.code } },
      update: {},
      create: {
        hotelId: hotel.id,
        name: hotelSeed.outlet.name,
        code: hotelSeed.outlet.code,
        taxRateId: taxRateIds[0],
      },
    });

    for (const label of ["T1", "T2"]) {
      await prisma.diningTable.upsert({
        where: { outletId_label: { outletId: outlet.id, label } },
        update: {},
        create: { hotelId: hotel.id, outletId: outlet.id, label, seats: 4 },
      });
    }

    const foodCategory = await prisma.menuCategory.upsert({
      where: { outletId_name: { outletId: outlet.id, name: "Food" } },
      update: {},
      create: { hotelId: hotel.id, outletId: outlet.id, name: "Food", sortOrder: 0 },
    });
    const drinksCategory = await prisma.menuCategory.upsert({
      where: { outletId_name: { outletId: outlet.id, name: "Drinks" } },
      update: {},
      create: { hotelId: hotel.id, outletId: outlet.id, name: "Drinks", sortOrder: 1 },
    });

    await prisma.menuItem.upsert({
      where: { id: `${outlet.id}-veg-soup` },
      update: {},
      create: {
        id: `${outlet.id}-veg-soup`,
        hotelId: hotel.id,
        outletId: outlet.id,
        categoryId: foodCategory.id,
        name: "Veg Soup",
        pricePaise: 20000,
        taxRateId: taxRateIds[0],
        station: "kitchen",
      },
    });
    await prisma.menuItem.upsert({
      where: { id: `${outlet.id}-mojito` },
      update: {},
      create: {
        id: `${outlet.id}-mojito`,
        hotelId: hotel.id,
        outletId: outlet.id,
        categoryId: drinksCategory.id,
        name: "Mojito",
        pricePaise: 30000,
        taxRateId: taxRateIds[0],
        station: "bar",
      },
    });

    const kitchenConnectionConfig = { host: "127.0.0.1", port: hotelSeed.printerPorts.kitchen };
    const kitchenPrinter = await prisma.printer.upsert({
      where: { id: `${hotel.id}-kitchen-printer` },
      update: { connectionConfig: kitchenConnectionConfig },
      create: {
        id: `${hotel.id}-kitchen-printer`,
        hotelId: hotel.id,
        name: "Kitchen Printer",
        connectionType: "virtual",
        connectionConfig: kitchenConnectionConfig,
      },
    });
    const barConnectionConfig = { host: "127.0.0.1", port: hotelSeed.printerPorts.bar };
    const barPrinter = await prisma.printer.upsert({
      where: { id: `${hotel.id}-bar-printer` },
      update: { connectionConfig: barConnectionConfig },
      create: {
        id: `${hotel.id}-bar-printer`,
        hotelId: hotel.id,
        name: "Bar Printer",
        connectionType: "virtual",
        connectionConfig: barConnectionConfig,
      },
    });

    await prisma.printerRoute.upsert({
      where: { outletId_station: { outletId: outlet.id, station: "kitchen" } },
      update: {},
      create: { hotelId: hotel.id, outletId: outlet.id, station: "kitchen", printerId: kitchenPrinter.id },
    });
    await prisma.printerRoute.upsert({
      where: { outletId_station: { outletId: outlet.id, station: "bar" } },
      update: {},
      create: { hotelId: hotel.id, outletId: outlet.id, station: "bar", printerId: barPrinter.id },
    });

    console.log(`  owner login: ${hotelSeed.owner.email} / ${hotelSeed.owner.password}`);
    console.log(`  captain PIN login: ${hotelSeed.captain.name} / ${hotelSeed.captain.pin}`);
  }

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
