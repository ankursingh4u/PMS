import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatPaise } from "@hotel-suite/shared";
import { api } from "../lib/api-client";

interface Dashboard {
  businessDate: string;
  todayRevenuePaise: number;
  occupancyPercent: number;
  fbSalesPaise: number;
  cashInHandPaise: number;
  alerts: string[];
  last30Days: { date: string; revenuePaise: number }[];
}
interface GstRow {
  month: string;
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
}
interface ProfitLoss {
  revenue: { name: string; amountPaise: number }[];
  expense: { name: string; amountPaise: number }[];
  totalRevenuePaise: number;
  totalExpensePaise: number;
  netProfitPaise: number;
}

type Tab = "dashboard" | "gst" | "pnl";

export function ReportsPage() {
  const [tab, setTab] = useState<Tab>("dashboard");

  return (
    <div className="p-4 sm:p-8">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Reports</h1>
        <div className="flex gap-2">
          {(["dashboard", "gst", "pnl"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-md px-3 py-1 text-sm ${tab === t ? "bg-secondary font-medium" : "text-muted-foreground"}`}
            >
              {t === "dashboard" ? "Dashboard" : t === "gst" ? "GST summary" : "P&L"}
            </button>
          ))}
        </div>
      </div>

      {tab === "dashboard" && <DashboardTab />}
      {tab === "gst" && <GstTab />}
      {tab === "pnl" && <ProfitLossTab />}
    </div>
  );
}

function DashboardTab() {
  const { data } = useQuery<Dashboard>({ queryKey: ["resource", "/reports/dashboard"], queryFn: () => api.get("/reports/dashboard") });
  if (!data) return <p className="text-sm text-muted-foreground">Loading…</p>;

  const maxRevenue = Math.max(1, ...data.last30Days.map((d) => d.revenuePaise));

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card label="Today's revenue" value={formatPaise(data.todayRevenuePaise)} />
        <Card label="Occupancy" value={`${data.occupancyPercent}%`} />
        <Card label="F&B sales" value={formatPaise(data.fbSalesPaise)} />
        <Card label="Cash in hand" value={formatPaise(data.cashInHandPaise)} />
      </div>

      {data.alerts.length > 0 && (
        <div className="flex flex-col gap-1 rounded-lg border border-border bg-card p-3">
          {data.alerts.map((a, i) => (
            <p key={i} className="text-sm text-amber-600 dark:text-amber-400">
              ⚠ {a}
            </p>
          ))}
        </div>
      )}

      <div className="rounded-lg border border-border bg-card p-4">
        <p className="mb-2 text-sm font-medium">Revenue, last 30 days</p>
        <div className="flex h-32 items-end gap-1">
          {data.last30Days.map((d) => (
            <div
              key={d.date}
              title={`${d.date}: ${formatPaise(d.revenuePaise)}`}
              className="flex-1 rounded-t bg-primary/60"
              style={{ height: `${Math.max(2, (d.revenuePaise / maxRevenue) * 100)}%` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function Card({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function GstTab() {
  const { data } = useQuery<GstRow[]>({ queryKey: ["resource", "/reports/gst-summary"], queryFn: () => api.get("/reports/gst-summary") });
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-left text-sm">
        <thead className="bg-secondary text-secondary-foreground">
          <tr>
            <th className="p-2 font-medium">Month</th>
            <th className="p-2 font-medium">Taxable</th>
            <th className="p-2 font-medium">CGST</th>
            <th className="p-2 font-medium">SGST</th>
            <th className="p-2 font-medium">IGST</th>
            <th className="p-2 font-medium">Total</th>
          </tr>
        </thead>
        <tbody>
          {(data ?? []).map((row) => (
            <tr key={row.month} className="border-t border-border">
              <td className="p-2">{row.month}</td>
              <td className="p-2 tabular-nums">{formatPaise(row.taxable)}</td>
              <td className="p-2 tabular-nums">{formatPaise(row.cgst)}</td>
              <td className="p-2 tabular-nums">{formatPaise(row.sgst)}</td>
              <td className="p-2 tabular-nums">{formatPaise(row.igst)}</td>
              <td className="p-2 tabular-nums">{formatPaise(row.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ProfitLossTab() {
  const { data } = useQuery<ProfitLoss>({ queryKey: ["resource", "/reports/profit-loss"], queryFn: () => api.get("/reports/profit-loss") });
  if (!data) return <p className="text-sm text-muted-foreground">Loading…</p>;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="rounded-lg border border-border bg-card p-4">
        <p className="mb-2 text-sm font-medium">Revenue</p>
        {data.revenue.map((r) => (
          <div key={r.name} className="flex justify-between text-sm">
            <span>{r.name}</span>
            <span className="tabular-nums">{formatPaise(r.amountPaise)}</span>
          </div>
        ))}
        <div className="mt-2 flex justify-between border-t border-border pt-2 text-sm font-medium">
          <span>Total</span>
          <span className="tabular-nums">{formatPaise(data.totalRevenuePaise)}</span>
        </div>
      </div>
      <div className="rounded-lg border border-border bg-card p-4">
        <p className="mb-2 text-sm font-medium">Expenses</p>
        {data.expense.map((e) => (
          <div key={e.name} className="flex justify-between text-sm">
            <span>{e.name}</span>
            <span className="tabular-nums">{formatPaise(e.amountPaise)}</span>
          </div>
        ))}
        <div className="mt-2 flex justify-between border-t border-border pt-2 text-sm font-medium">
          <span>Total</span>
          <span className="tabular-nums">{formatPaise(data.totalExpensePaise)}</span>
        </div>
      </div>
      <div className="rounded-lg border border-border bg-card p-4 sm:col-span-2">
        <div className="flex justify-between text-base font-semibold">
          <span>Net profit</span>
          <span className="tabular-nums">{formatPaise(data.netProfitPaise)}</span>
        </div>
      </div>
    </div>
  );
}
