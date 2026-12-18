import { ThermalPrinter, PrinterTypes } from "node-thermal-printer";
import { ensureVirtualListener } from "./virtual-listener";

export interface PrinterRow {
  id: string;
  name: string;
  connectionType: "network" | "usb" | "virtual";
  connectionConfig: Record<string, unknown>;
}

/**
 * Network and virtual printers both speak ESC/POS over TCP — virtual just
 * points at our own dev listener instead of real hardware, so swapping one
 * for the other later is a config change (host/port), not a code change.
 */
export async function printPayload(printer: PrinterRow, payload: string): Promise<void> {
  if (printer.connectionType === "usb") {
    const devicePath = String(printer.connectionConfig.devicePath ?? "");
    if (!devicePath) throw new Error(`Printer "${printer.name}" has no devicePath configured`);
    const device = new ThermalPrinter({ type: PrinterTypes.EPSON, interface: devicePath });
    device.println(payload);
    await device.execute();
    return;
  }

  const host = String(printer.connectionConfig.host ?? "127.0.0.1");
  const port = Number(printer.connectionConfig.port ?? 9100);

  if (printer.connectionType === "virtual") {
    await ensureVirtualListener(port);
  }

  const device = new ThermalPrinter({ type: PrinterTypes.EPSON, interface: `tcp://${host}:${port}` });
  const connected = await device.isPrinterConnected();
  if (!connected) throw new Error(`Printer "${printer.name}" is not reachable at tcp://${host}:${port}`);
  device.println(payload);
  await device.execute();
}
