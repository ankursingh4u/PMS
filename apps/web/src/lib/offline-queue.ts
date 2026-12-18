import { api } from "./api-client";

const DB_NAME = "hotel-suite-captain";
const STORE = "queue";

export interface QueuedOrderItem {
  menuItemId: string;
  quantity?: number;
  modifierIds?: string[];
}

/**
 * One captain "send order" action, tracked through its sub-steps so a retry
 * after a partial failure (e.g. two of three items added, then the
 * connection drops) resumes from where it left off instead of re-sending
 * steps that already succeeded. `id` doubles as the server's clientOrderId —
 * POST /orders upserts on it, so even re-sending step 1 is itself safe.
 */
export interface QueuedOrder {
  id: string;
  outletId: string;
  tableId?: string;
  reservationId?: string;
  orderServerId?: string;
  pendingItems: QueuedOrderItem[];
  fire: boolean;
  fired: boolean;
  createdAt: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function saveQueueItem(item: QueuedOrder): Promise<void> {
  return withStore("readwrite", (store) => store.put(item)).then(() => undefined);
}

export function getQueue(): Promise<QueuedOrder[]> {
  return withStore("readonly", (store) => store.getAll());
}

export function removeQueueItem(id: string): Promise<void> {
  return withStore("readwrite", (store) => store.delete(id)).then(() => undefined);
}

/** Resumes a single queued order from wherever its sub-steps last left off. Throws on the first failed step. */
async function flushOne(item: QueuedOrder): Promise<void> {
  if (!item.orderServerId) {
    const order = await api.post("/orders", {
      clientOrderId: item.id,
      outletId: item.outletId,
      tableId: item.tableId,
      reservationId: item.reservationId,
      source: "captain",
    });
    item.orderServerId = order.id;
    await saveQueueItem(item);
  }

  while (item.pendingItems.length > 0) {
    const next = item.pendingItems[0];
    await api.post(`/orders/${item.orderServerId}/items`, next);
    item.pendingItems = item.pendingItems.slice(1);
    await saveQueueItem(item);
  }

  if (item.fire && !item.fired) {
    await api.post(`/orders/${item.orderServerId}/fire`);
    item.fired = true;
    await saveQueueItem(item);
  }
}

let inFlight: Promise<void> | null = null;

/**
 * Processes queued orders oldest-first, stopping at the first one that
 * still fails (network still down) so later-queued orders don't jump ahead
 * out of order. Safe to call repeatedly — on reconnect, on mount, on a timer.
 *
 * Re-entrant calls while a flush is already running return the SAME
 * in-flight promise instead of starting a second pass: two overlapping
 * flushes racing on the same queued order would each independently call
 * addItem/fire on their own stale snapshot of pendingItems, producing
 * duplicate items and KOTs even though each individual step is otherwise
 * idempotent. This is a real failure mode in practice — React's
 * StrictMode double-invokes effects in dev, and under real network
 * latency one flush can still be running when the next timer tick fires.
 */
export function flushQueue(): Promise<void> {
  if (inFlight) return inFlight;
  inFlight = runFlush().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function runFlush(): Promise<void> {
  const queue = (await getQueue()).sort((a, b) => a.createdAt - b.createdAt);
  for (const item of queue) {
    try {
      await flushOne(item);
      await removeQueueItem(item.id);
    } catch {
      return; // leave this and all later items queued; try again next time
    }
  }
}
