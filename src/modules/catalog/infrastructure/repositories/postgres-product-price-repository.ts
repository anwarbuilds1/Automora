import { PoolClient } from 'pg';
import { ProductPriceHistory } from '../../domain/entities/catalog-product';

interface PriceHistoryRow {
  id: string;
  organization_id: string;
  product_id: string;
  previous_price: string;
  new_price: string;
  currency: string;
  change_reason: string | null;
  changed_by: string | null;
  effective_date: Date;
  created_at: Date;
}

export class PostgresProductPriceRepository {
  async recordPriceHistory(
    client: PoolClient,
    data: Omit<ProductPriceHistory, 'id' | 'createdAt'>,
  ): Promise<ProductPriceHistory> {
    const query = `
      INSERT INTO catalog_product_price_history (
        organization_id, product_id, previous_price, new_price,
        currency, change_reason, changed_by, effective_date
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;
    const res = await client.query<PriceHistoryRow>(query, [
      data.organizationId,
      data.productId,
      data.previousPrice,
      data.newPrice,
      data.currency,
      data.changeReason ?? null,
      data.changedBy ?? null,
      data.effectiveDate,
    ]);
    const r = res.rows[0];
    return {
      id: r.id,
      organizationId: r.organization_id,
      productId: r.product_id,
      previousPrice: r.previous_price,
      newPrice: r.new_price,
      currency: r.currency,
      changeReason: r.change_reason,
      changedBy: r.changed_by,
      effectiveDate: r.effective_date,
      createdAt: r.created_at,
    };
  }

  async getPriceHistory(client: PoolClient, productId: string): Promise<ProductPriceHistory[]> {
    const res = await client.query<PriceHistoryRow>(
      'SELECT * FROM catalog_product_price_history WHERE product_id = $1 ORDER BY effective_date DESC',
      [productId],
    );
    return res.rows.map((r) => ({
      id: r.id,
      organizationId: r.organization_id,
      productId: r.product_id,
      previousPrice: r.previous_price,
      newPrice: r.new_price,
      currency: r.currency,
      changeReason: r.change_reason,
      changedBy: r.changed_by,
      effectiveDate: r.effective_date,
      createdAt: r.created_at,
    }));
  }
}
