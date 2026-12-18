import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { RequirePermission } from "../../common/decorators/require-permission.decorator";
import { TaxRateService } from "./tax-rate.service";
import { CreateTaxRateDto } from "./dto/create-tax-rate.dto";
import { UpdateTaxRateDto } from "./dto/update-tax-rate.dto";

@Controller("tax-rates")
@RequirePermission("tax_rate.manage")
export class TaxRateController {
  constructor(private readonly taxRates: TaxRateService) {}

  @Get()
  list() {
    return this.taxRates.list();
  }

  @Post()
  create(@Body() dto: CreateTaxRateDto) {
    return this.taxRates.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateTaxRateDto) {
    return this.taxRates.update(id, dto);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.taxRates.remove(id);
  }
}
