import { NavLink, Outlet } from "react-router";
import { Button, ThemeToggle } from "@hotel-suite/ui";
import { useAuth } from "./lib/auth-context";

const NAV_LINKS = [
  { to: "/today", label: "Today" },
  { to: "/guests", label: "Guests" },
  { to: "/pos", label: "POS" },
  { to: "/kitchen", label: "Kitchen" },
  { to: "/captain", label: "Captain" },
  { to: "/setup/floors", label: "Floors" },
  { to: "/setup/tax-rates", label: "Tax rates" },
  { to: "/setup/room-types", label: "Room types" },
  { to: "/setup/rooms", label: "Rooms" },
  { to: "/setup/outlets", label: "Outlets" },
  { to: "/setup/tables", label: "Tables" },
  { to: "/setup/menu-categories", label: "Menu categories" },
  { to: "/setup/menu-items", label: "Menu items" },
  { to: "/setup/stores", label: "Stores" },
  { to: "/setup/items", label: "Items" },
  { to: "/setup/vendors", label: "Vendors" },
  { to: "/purchase-orders", label: "Purchase orders" },
  { to: "/stock", label: "Stock" },
  { to: "/accounts", label: "Accounts" },
  { to: "/night-audit", label: "Night audit" },
  { to: "/reports", label: "Reports" },
  { to: "/setup/users", label: "Users" },
  { to: "/setup/roles", label: "Roles" },
];

export function AppShell() {
  const { tenant, logout } = useAuth();

  return (
    <div className="min-h-screen">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-semibold">Hotel Suite</span>
          <span className="text-sm text-muted-foreground">{tenant}</span>
          <nav className="flex flex-wrap gap-3 text-sm">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  isActive ? "font-medium text-foreground" : "text-muted-foreground"
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button variant="outline" size="sm" onClick={logout}>
            Log out
          </Button>
        </div>
      </header>
      <Outlet />
    </div>
  );
}
