import { RbacGuard, TenantRequest } from '../../../organization';
import { QuotationRevisionService } from '../../application/services/quotation-revision-service';
import { QuotationLifecycleService } from '../../application/services/quotation-lifecycle-service';
import { PostgresQuotationVersionRepository } from '../../infrastructure/repositories/postgres-quotation-version-repository';
import { PostgresQuotationItemRepository } from '../../infrastructure/repositories/postgres-quotation-item-repository';
import { ApplyApprovalProofDto, BranchRevisionDto } from '../../application/dtos/revision-dtos';
import { QuotationMaskingHelper } from './quotation-masking-helper';
import { RevisionDiffEngine } from '../../domain/services/revision-diff-engine';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';

export class QuotationVersionController {
  constructor(
    private readonly revisionService: QuotationRevisionService,
    private readonly lifecycleService: QuotationLifecycleService,
    private readonly versionRepo: PostgresQuotationVersionRepository,
    private readonly itemRepo: PostgresQuotationItemRepository,
    private readonly pool: Pool,
  ) {}

  async getVersion(req: TenantRequest, quotationId: string, versionNumber: number) {
    RbacGuard.assertPermission(req, 'quotation:read_commercial');
    const tenantId = req.tenant!.id;
    const hasCostAccess = QuotationMaskingHelper.hasCostMarginAccess(req);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const version = await this.versionRepo.findByVersionNumber(
          client,
          quotationId,
          versionNumber,
        );
        if (!version) {
          throw new NotFoundError(`Rev ${versionNumber} not found for quotation ${quotationId}`);
        }

        const items = await this.itemRepo.listByVersionId(client, version.id);

        const maskedVersion = QuotationMaskingHelper.maskVersion(version, hasCostAccess);
        const maskedItems = items.map((it) => QuotationMaskingHelper.maskItem(it, hasCostAccess));

        return {
          success: true,
          data: {
            version: maskedVersion,
            items: maskedItems,
          },
        };
      },
      { pool: this.pool },
    );
  }

  async branchRevision(req: TenantRequest, quotationId: string, body: BranchRevisionDto) {
    RbacGuard.assertPermission(req, 'quotation:create_revision');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const hasCostAccess = QuotationMaskingHelper.hasCostMarginAccess(req);
    const result = await this.revisionService.branchRevision(tenantId, actorId, quotationId, body);
    return {
      success: true,
      data: {
        quotation: result.quotation,
        version: QuotationMaskingHelper.maskVersion(result.version, hasCostAccess),
        items: result.items.map((it) => QuotationMaskingHelper.maskItem(it, hasCostAccess)),
      },
    };
  }

  async submitForApproval(req: TenantRequest, quotationId: string, versionNumber: number) {
    RbacGuard.assertPermission(req, 'quotation:submit_approval');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const hasCostAccess = QuotationMaskingHelper.hasCostMarginAccess(req);
    const result = await this.lifecycleService.submitForApproval(
      tenantId,
      actorId,
      quotationId,
      versionNumber,
    );
    return {
      success: true,
      data: QuotationMaskingHelper.maskVersion(result, hasCostAccess),
    };
  }

  async applyApprovalProof(
    req: TenantRequest,
    quotationId: string,
    versionNumber: number,
    body: ApplyApprovalProofDto,
  ) {
    RbacGuard.assertPermission(req, 'quotation:approve');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const hasCostAccess = QuotationMaskingHelper.hasCostMarginAccess(req);
    const result = await this.lifecycleService.applyApprovalProof(
      tenantId,
      actorId,
      quotationId,
      versionNumber,
      body,
    );
    return {
      success: true,
      data: QuotationMaskingHelper.maskVersion(result, hasCostAccess),
    };
  }

  async dispatchQuotation(req: TenantRequest, quotationId: string, versionNumber: number) {
    RbacGuard.assertPermission(req, 'quotation:dispatch');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const hasCostAccess = QuotationMaskingHelper.hasCostMarginAccess(req);
    const result = await this.lifecycleService.dispatchQuotation(
      tenantId,
      actorId,
      quotationId,
      versionNumber,
    );
    return {
      success: true,
      data: QuotationMaskingHelper.maskVersion(result, hasCostAccess),
    };
  }

  async compareRevisions(
    req: TenantRequest,
    quotationId: string,
    fromVersionNumber: number,
    toVersionNumber: number,
  ) {
    RbacGuard.assertPermission(req, 'quotation:read_commercial');
    const tenantId = req.tenant!.id;
    const hasCostAccess = QuotationMaskingHelper.hasCostMarginAccess(req);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const verA = await this.versionRepo.findByVersionNumber(
          client,
          quotationId,
          fromVersionNumber,
        );
        if (!verA) {
          throw new NotFoundError(`Rev ${fromVersionNumber} not found`);
        }

        const verB = await this.versionRepo.findByVersionNumber(
          client,
          quotationId,
          toVersionNumber,
        );
        if (!verB) {
          throw new NotFoundError(`Rev ${toVersionNumber} not found`);
        }

        const itemsA = await this.itemRepo.listByVersionId(client, verA.id);
        const itemsB = await this.itemRepo.listByVersionId(client, verB.id);

        const diff = RevisionDiffEngine.compare(verA, itemsA, verB, itemsB);
        return {
          success: true,
          data: {
            ...diff,
            financialVariance: QuotationMaskingHelper.maskFinancialVariance(
              diff.financialVariance,
              hasCostAccess,
            ),
          },
        };
      },
      { pool: this.pool },
    );
  }
}
