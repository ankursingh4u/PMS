import { Body, Controller, Get, Param, Post, Req } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { GoodsReceiptService } from "./goods-receipt.service";
import { CreateDirectReceiptDto } from "./dto/create-direct-receipt.dto";

@Controller("goods-receipts")
@RequirePermission("purchase.manage")
export class GoodsReceiptController {
  constructor(private readonly goodsReceipts: GoodsReceiptService) {}

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.goodsReceipts.findOne(id);
  }

  /** A direct purchase with no linked PurchaseOrder. */
  @Post()
  createDirect(@Body() dto: CreateDirectReceiptDto, @Req() req: any) {
    return this.goodsReceipts.createDirect(dto, req.user.id);
  }
}
