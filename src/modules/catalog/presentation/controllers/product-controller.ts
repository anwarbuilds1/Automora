import { ProductService } from '../../application/services/product-service';
import { RbacGuard, TenantRequest } from '../../../../modules/organization';
import {
  CreateProductDto,
  UpdateProductDto,
  UpdateProductPriceDto,
} from '../../application/dtos/product-dtos';

export class ProductController {
  constructor(private readonly productService: ProductService) {}

  async createProduct(req: TenantRequest, body: CreateProductDto) {
    RbacGuard.assertPermission(req, 'catalog:create');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const product = await this.productService.createProduct(tenantId, actorId, body);
    return { success: true, data: product };
  }

  async updateProduct(req: TenantRequest, id: string, body: UpdateProductDto) {
    RbacGuard.assertPermission(req, 'catalog:update');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const updated = await this.productService.updateProduct(tenantId, actorId, id, body);
    return { success: true, data: updated };
  }

  async updatePrice(req: TenantRequest, id: string, body: UpdateProductPriceDto) {
    RbacGuard.assertPermission(req, 'catalog:manage_prices');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const updated = await this.productService.updateProductPrice(tenantId, actorId, null, id, body);
    return { success: true, data: updated };
  }

  async getProduct(req: TenantRequest, id: string) {
    RbacGuard.assertPermission(req, 'catalog:read');
    const tenantId = req.tenant!.id;
    const product = await this.productService.getProduct(tenantId, id);
    return { success: true, data: product };
  }

  async getPriceHistory(req: TenantRequest, id: string) {
    RbacGuard.assertPermission(req, 'catalog:read');
    const tenantId = req.tenant!.id;
    const history = await this.productService.getProductPriceHistory(tenantId, id);
    return { success: true, data: history };
  }

  async archiveProduct(req: TenantRequest, id: string) {
    RbacGuard.assertPermission(req, 'catalog:delete');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    await this.productService.archiveProduct(tenantId, actorId, id);
    return { success: true, message: 'Product archived successfully.' };
  }

  async listProducts(
    req: TenantRequest,
    query?: {
      search?: string;
      manufacturer?: string;
      category?: string;
      isActive?: boolean;
      limit?: number;
      offset?: number;
    },
  ) {
    RbacGuard.assertPermission(req, 'catalog:read');
    const tenantId = req.tenant!.id;
    const result = await this.productService.listProducts(tenantId, query);
    return { success: true, data: result.items, total: result.total };
  }
}
