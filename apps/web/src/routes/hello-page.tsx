import { motion, useReducedMotion } from "motion/react";
import { useQuery } from "@tanstack/react-query";
import { Button, ThemeToggle, shellIn } from "@hotel-suite/ui";
import { formatPaise } from "@hotel-suite/shared";

async function fetchHealth() {
  const res = await fetch("/api/health");
  if (!res.ok) throw new Error("API not reachable");
  return res.json() as Promise<{ status: string; database: string }>;
}

export function HelloPage() {
  const shouldReduceMotion = useReducedMotion();
  const health = useQuery({ queryKey: ["health"], queryFn: fetchHealth, retry: false });

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 p-4 sm:p-8">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold sm:text-2xl">Hotel Suite</h1>
        <ThemeToggle />
      </header>

      <motion.div
        initial={shouldReduceMotion ? false : shellIn.initial}
        animate={shellIn.animate}
        transition={shellIn.transition}
        className="rounded-lg border border-border bg-card p-6 text-card-foreground"
      >
        <p className="text-sm text-muted-foreground">Phase 0: Foundation</p>
        <h2 className="mt-1 text-lg font-medium">
          Monorepo, theme, motion and API wiring are live.
        </h2>
        <p className="mt-4 text-sm tabular-nums text-muted-foreground">
          Sample GST-inclusive line: {formatPaise(118000)}
        </p>

        <div className="mt-4 flex items-center gap-3">
          <Button onClick={() => health.refetch()}>Check API health</Button>
          <span className="text-sm text-muted-foreground">
            {health.isFetching
              ? "Checking…"
              : health.isError
                ? "API not reachable yet"
                : health.data
                  ? `${health.data.status} · db ${health.data.database}`
                  : "Not checked yet"}
          </span>
        </div>
      </motion.div>

      <div
        className="grid gap-4"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}
      >
        {["Reception", "POS", "Captain", "Accounts"].map((label) => (
          <div
            key={label}
            className="rounded-md border border-border bg-secondary p-4 text-center text-sm text-secondary-foreground"
          >
            {label}
          </div>
        ))}
      </div>
    </main>
  );
}
