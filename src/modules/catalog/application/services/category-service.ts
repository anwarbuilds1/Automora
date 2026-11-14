import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { ConflictError } from '../../../../shared/errors/conflict-error';
import { PostgresCategoryRepository } from '../../infrastructure/repositories/postgres-category-repository';
import { PostgresCatalogActivityRepository } from '../../infrastructure/repositories/postgres-catalog-activity-repository';
import { CatalogCategory } from '../../domain/entities/catalog-category';
import {
  CreateCategoryDto,
  createCategorySchema,
  UpdateCategoryDto,
  updateCategorySchema,
} from '../dtos/category-dtos';

export class CategoryService {
  constructor(
    private readonly categoryRepo: PostgresCategoryRepository,
    private readonly activityRepo: PostgresCatalogActivityRepository,
    private readonly pool: Pool,
  ) {}

  async createCategory(
    tenantId: string,
    actorId: string,
    dto: CreateCategoryDto,
  ): Promise<CatalogCategory> {
    const validated = createCategorySchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const existing = await this.categoryRepo.findByCode(client, validated.code);
        if (existing) {
          throw new ConflictError(`Category code '${validated.code}' is already in use.`);
        }

        if (validated.parentCategoryId) {
          const parent = await this.categoryRepo.findById(client, validated.parentCategoryId);
          if (!parent) {
            throw new NotFoundError(
              `Parent category '${validated.parentCategoryId}' does not exist.`,
            );
          }
        }

        const category = await this.categoryRepo.create(client, {
          organizationId: tenantId,
          code: validated.code,
          name: validated.name,
          description: validated.description ?? null,
          parentCategoryId: validated.parentCategoryId ?? null,
          isActive: validated.isActive,
        });

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          entityType: 'CATEGORY',
          entityId: category.id,
          activityType: 'CATEGORY_CREATED',
          actorId,
          description: `Category '${category.name}' (${category.code}) created.`,
          metadata: { code: category.code, name: category.name },
        });

        return category;
      },
      { pool: this.pool },
    );
  }

  async updateCategory(
    tenantId: string,
    actorId: string,
    id: string,
    dto: UpdateCategoryDto,
  ): Promise<CatalogCategory> {
    const validated = updateCategorySchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const existing = await this.categoryRepo.findById(client, id);
        if (!existing) {
          throw new NotFoundError(`Category with ID '${id}' not found.`);
        }

        if (validated.parentCategoryId !== undefined && validated.parentCategoryId !== null) {
          if (validated.parentCategoryId === id) {
            throw new ConflictError('A category cannot be its own parent.');
          }
          const parent = await this.categoryRepo.findById(client, validated.parentCategoryId);
          if (!parent) {
            throw new NotFoundError(
              `Parent category '${validated.parentCategoryId}' does not exist.`,
            );
          }
          const isCyclic = await this.categoryRepo.isAncestor(
            client,
            id,
            validated.parentCategoryId,
          );
          if (isCyclic) {
            throw new ConflictError(
              `Circular category hierarchy detected: category '${id}' is an ancestor of '${validated.parentCategoryId}'.`,
            );
          }
        }

        const updated = await this.categoryRepo.update(client, id, validated);
        if (!updated) {
          throw new NotFoundError(`Category with ID '${id}' not found.`);
        }

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          entityType: 'CATEGORY',
          entityId: id,
          activityType: 'CATEGORY_UPDATED',
          actorId,
          description: `Category '${updated.name}' updated.`,
          metadata: { updates: validated },
        });

        return updated;
      },
      { pool: this.pool },
    );
  }

  async getCategory(tenantId: string, id: string): Promise<CatalogCategory> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const category = await this.categoryRepo.findById(client, id);
        if (!category) {
          throw new NotFoundError(`Category with ID '${id}' not found.`);
        }
        return category;
      },
      { pool: this.pool },
    );
  }

  async listCategories(
    tenantId: string,
    options?: { isActive?: boolean; limit?: number; offset?: number },
  ): Promise<{ items: CatalogCategory[]; total: number }> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.categoryRepo.list(client, options);
      },
      { pool: this.pool },
    );
  }
}
