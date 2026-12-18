import { config } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { printPayload, type PrinterRow } from "./printer-driver";

// Root .env, same convention as apps/api/src/load-env.ts (ESM here, so
// __dirname isn't available — derive it from import.meta.url instead).
const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, "../../../.env") });

const API_BASE = process.env.PRINT_BRIDGE_API_BASE ?? "http://localhost:3001";
const TENANT_SUBDOMAIN = process.env.PRINT_BRIDGE_TENANT_SUBDOMAIN ?? "sunrise";
const API_KEY = process.env.PRINT_BRIDGE_API_KEY ?? "";
const POLL_INTERVAL_MS = 2000;

interface PrintJob {
  id: string;
  printer: PrinterRow;
  payload: string;
}

function headers(extra?: Record<string, string>) {
  return {
    "X-Print-Bridge-Key": API_KEY,
    "X-Tenant-Subdomain": TENANT_SUBDOMAIN,
    ...extra,
  };
}

async function pollOnce(): Promise<void> {
  const res = await fetch(`${API_BASE}/print-jobs/poll`, { headers: headers() });
  if (!res.ok) {
    console.error(`[print-bridge] poll failed: ${res.status}`);
    return;
  }

  // An empty queue responds with an empty body (NestJS sends no content for
  // a `null` return), not the JSON literal "null" — res.json() would throw.
  const text = await res.text();
  if (!text) return;
  const job = JSON.parse(text) as PrintJob;

  console.log(`[print-bridge] claimed job ${job.id} -> printer "${job.printer.name}"`);
  try {
    await printPayload(job.printer, job.payload);
    await report(job.id, "printed");
    console.log(`[print-bridge] job ${job.id} printed`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await report(job.id, "failed", message);
    console.error(`[print-bridge] job ${job.id} failed: ${message}`);
  }
}

async function report(jobId: string, status: "printed" | "failed", error?: string): Promise<void> {
  await fetch(`${API_BASE}/print-jobs/${jobId}/report`, {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ status, error }),
  });
}

async function loop(): Promise<void> {
  for (;;) {
    try {
      await pollOnce();
    } catch (err) {
      console.error("[print-bridge] poll loop error:", err);
    }
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
  }
}

console.log(`[print-bridge] polling ${API_BASE} for tenant "${TENANT_SUBDOMAIN}" every ${POLL_INTERVAL_MS}ms`);
loop();
