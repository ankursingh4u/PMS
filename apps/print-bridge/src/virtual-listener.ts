import net from "node:net";

/**
 * Dev-only stand-in for a real network thermal printer: a bare TCP socket
 * that logs whatever bytes it receives. `connectionType: "virtual"` printers
 * point their node-thermal-printer network interface at one of these instead
 * of real hardware, so the full routing/print pipeline is exercised without
 * needing a physical printer. Listeners are started lazily, one per distinct
 * port encountered in a print job's connectionConfig.
 */
const listeners = new Map<number, Promise<net.Server>>();

export function ensureVirtualListener(port: number): Promise<net.Server> {
  const existing = listeners.get(port);
  if (existing) return existing;

  const started = new Promise<net.Server>((resolve, reject) => {
    const server = net.createServer((socket) => {
      let buffer = "";
      socket.on("data", (chunk) => {
        buffer += chunk.toString("utf8");
      });
      socket.on("end", () => {
        console.log(`[virtual-printer:${port}] received ${buffer.length} bytes:\n${buffer}\n---`);
      });
    });

    server.on("error", (err) => {
      console.error(`[virtual-printer:${port}] error:`, err);
      reject(err);
    });

    server.listen(port, "127.0.0.1", () => {
      console.log(`[virtual-printer] listening on tcp://127.0.0.1:${port}`);
      resolve(server);
    });
  });

  listeners.set(port, started);
  return started;
}
