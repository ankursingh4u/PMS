import { Controller, Get, Header, Param, Res } from "@nestjs/common";
import type { Response } from "express";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { InvoiceService } from "./invoice.service";
import { renderInvoicePdf } from "./invoice-pdf";

@Controller("invoices")
@RequirePermission("invoice.issue")
export class InvoiceController {
  constructor(private readonly invoices: InvoiceService) {}

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.invoices.findOne(id);
  }

  @Get(":id/pdf")
  @Header("Content-Type", "application/pdf")
  async pdf(@Param("id") id: string, @Res() res: Response) {
    const invoice = await this.invoices.getInvoiceWithDetails(id);
    const buffer = await renderInvoicePdf({
      hotelName: invoice.hotel.name,
      hotelGstin: invoice.hotel.gstin ?? "",
      invoiceNumber: invoice.invoiceNumber,
      issuedAt: invoice.issuedAt,
      placeOfSupply: invoice.placeOfSupply,
      guestName: invoice.guestName,
      lines: invoice.folio.lines.map((l) => ({
        description: l.description,
        taxableAmount: l.taxableAmount,
        cgstAmount: l.cgstAmount,
        sgstAmount: l.sgstAmount,
        grossAmount: l.grossAmount,
      })),
      taxableAmount: invoice.taxableAmount,
      cgstAmount: invoice.cgstAmount,
      sgstAmount: invoice.sgstAmount,
      igstAmount: invoice.igstAmount,
      totalAmount: invoice.totalAmount,
    });
    res.setHeader("Content-Disposition", `inline; filename="${invoice.invoiceNumber.replace(/\//g, "-")}.pdf"`);
    res.send(buffer);
  }
}
