import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { VendorService } from "./vendor.service";
import { CreateVendorDto } from "./dto/create-vendor.dto";
import { UpdateVendorDto } from "./dto/update-vendor.dto";

@Controller("vendors")
@RequirePermission("vendor.manage")
export class VendorController {
  constructor(private readonly vendors: VendorService) {}

  @Get()
  list() {
    return this.vendors.list();
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.vendors.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateVendorDto) {
    return this.vendors.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateVendorDto) {
    return this.vendors.update(id, dto);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.vendors.remove(id);
  }
}
