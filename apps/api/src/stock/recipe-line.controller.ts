import { Body, Controller, Get, Param, Patch } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { RecipeLineService } from "./recipe-line.service";
import { UpdateRecipeDto } from "./dto/update-recipe.dto";

@Controller("menu-items/:menuItemId/recipe")
@RequirePermission("stock.manage")
export class RecipeLineController {
  constructor(private readonly recipeLines: RecipeLineService) {}

  @Get()
  list(@Param("menuItemId") menuItemId: string) {
    return this.recipeLines.list(menuItemId);
  }

  @Patch()
  replace(@Param("menuItemId") menuItemId: string, @Body() dto: UpdateRecipeDto) {
    return this.recipeLines.replace(menuItemId, dto);
  }
}
