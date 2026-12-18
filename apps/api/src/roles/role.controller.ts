import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { RoleService } from "./role.service";
import { CreateRoleDto } from "./dto/create-role.dto";
import { UpdateRoleDto } from "./dto/update-role.dto";

@Controller()
@RequirePermission("role.manage")
export class RoleController {
  constructor(private readonly roles: RoleService) {}

  @Get("roles")
  list() {
    return this.roles.list();
  }

  @Get("permissions")
  listPermissions() {
    return this.roles.listPermissions();
  }

  @Post("roles")
  create(@Body() dto: CreateRoleDto) {
    return this.roles.create(dto);
  }

  @Patch("roles/:id")
  update(@Param("id") id: string, @Body() dto: UpdateRoleDto) {
    return this.roles.update(id, dto);
  }

  @Delete("roles/:id")
  remove(@Param("id") id: string) {
    return this.roles.remove(id);
  }
}
