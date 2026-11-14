import { RbacGuard, TenantRequest } from '../../../organization';
import { QuotationItemService } from '../../application/services/quotation-item-service';
import { AddLineItemDto, UpdateLineItemDto } from '../../application/dtos/line-item-dtos';
import { QuotationMaskingHelper } from './quotation-masking-helper';

export class QuotationItemController {
  constructor(private readonly itemService: QuotationItemService) {}

  async addItem(
    req: TenantRequest,
    quotationId: string,
    versionNumber: number,
    body: AddLineItemDto,
  ) {
    RbacGuard.assertPermission(req, 'quotation:update_draft');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const hasCostAccess = QuotationMaskingHelper.hasCostMarginAccess(req);
    const result = await this.itemService.addItem(
      tenantId,
      actorId,
      quotationId,
      versionNumber,
      body,
    );
    return {
      success: true,
      data: {
        item: QuotationMaskingHelper.maskItem(result.item, hasCostAccess),
        version: QuotationMaskingHelper.maskVersion(result.version, hasCostAccess),
      },
    };
  }

  async updateItem(
    req: TenantRequest,
    quotationId: string,
    versionNumber: number,
    itemId: string,
    body: UpdateLineItemDto,
  ) {
    RbacGuard.assertPermission(req, 'quotation:update_draft');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const hasCostAccess = QuotationMaskingHelper.hasCostMarginAccess(req);
    const result = await this.itemService.updateItem(
      tenantId,
      actorId,
      quotationId,
      versionNumber,
      itemId,
      body,
    );
    return {
      success: true,
      data: {
        item: QuotationMaskingHelper.maskItem(result.item, hasCostAccess),
        version: QuotationMaskingHelper.maskVersion(result.version, hasCostAccess),
      },
    };
  }

  async deleteItem(req: TenantRequest, quotationId: string, versionNumber: number, itemId: string) {
    RbacGuard.assertPermission(req, 'quotation:update_draft');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const hasCostAccess = QuotationMaskingHelper.hasCostMarginAccess(req);
    const result = await this.itemService.deleteItem(
      tenantId,
      actorId,
      quotationId,
      versionNumber,
      itemId,
    );
    return {
      success: true,
      data: {
        version: QuotationMaskingHelper.maskVersion(result.version, hasCostAccess),
      },
    };
  }
}
