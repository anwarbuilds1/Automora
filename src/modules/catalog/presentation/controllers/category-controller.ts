import { CategoryService } from '../../application/services/category-service';
import { RbacGuard, TenantRequest } from '../../../../modules/organization';
import { CreateCategoryDto, UpdateCategoryDto } from '../../application/dtos/category-dtos';

export class CategoryController {
  constructor(private readonly categoryService: CategoryService) {}

  async createCategory(req: TenantRequest, body: CreateCategoryDto) {
    RbacGuard.assertPermission(req, 'catalog:create');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const category = await this.categoryService.createCategory(tenantId, actorId, body);
    return { success: true, data: category };
  }

  async updateCategory(req: TenantRequest, id: string, body: UpdateCategoryDto) {
    RbacGuard.assertPermission(req, 'catalog:update');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const updated = await this.categoryService.updateCategory(tenantId, actorId, id, body);
    return { success: true, data: updated };
  }

  async getCategory(req: TenantRequest, id: string) {
    RbacGuard.assertPermission(req, 'catalog:read');
    const tenantId = req.tenant!.id;
    const category = await this.categoryService.getCategory(tenantId, id);
    return { success: true, data: category };
  }

  async listCategories(
    req: TenantRequest,
    query?: { isActive?: boolean; limit?: number; offset?: number },
  ) {
    RbacGuard.assertPermission(req, 'catalog:read');
    const tenantId = req.tenant!.id;
    const result = await this.categoryService.listCategories(tenantId, query);
    return { success: true, data: result.items, total: result.total };
  }
}
