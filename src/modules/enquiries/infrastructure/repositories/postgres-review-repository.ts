import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import {
  TechnicalReview,
  ReviewOutcome,
  ReviewStatus,
  FeasibilityAssessment,
} from '../../domain/entities/review';

interface ReviewRow {
  id: string;
  organization_id: string;
  enquiry_id: string;
  reviewer_id: string;
  review_status: string;
  technical_observations: string | null;
  feasibility_assessment: string;
  missing_information: string | null;
  review_date: Date;
  outcome: string | null;
  created_at: Date;
  updated_at: Date;
}

function mapRow(row: ReviewRow): TechnicalReview {
  return {
    id: row.id,
    organizationId: row.organization_id,
    enquiryId: row.enquiry_id,
    reviewerId: row.reviewer_id,
    reviewStatus: row.review_status as ReviewStatus,
    technicalObservations: row.technical_observations,
    feasibilityAssessment: row.feasibility_assessment as FeasibilityAssessment,
    missingInformation: row.missing_information,
    reviewDate: row.review_date,
    outcome: row.outcome as ReviewOutcome,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class PostgresReviewRepository {
  async create(
    client: PoolClient,
    review: Omit<TechnicalReview, 'id' | 'createdAt' | 'updatedAt'>,
    id?: string,
  ): Promise<TechnicalReview> {
    const reviewId = id ?? randomUUID();
    const query = `
      INSERT INTO enquiry_technical_reviews (
        id, organization_id, enquiry_id, reviewer_id, review_status,
        technical_observations, feasibility_assessment, missing_information,
        review_date, outcome
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `;
    const values = [
      reviewId,
      review.organizationId,
      review.enquiryId,
      review.reviewerId,
      review.reviewStatus ?? 'IN_PROGRESS',
      review.technicalObservations ?? null,
      review.feasibilityAssessment ?? 'FEASIBLE',
      review.missingInformation ?? null,
      review.reviewDate ?? new Date(),
      review.outcome ?? null,
    ];

    const result = await client.query<ReviewRow>(query, values);
    return mapRow(result.rows[0]);
  }

  async findById(client: PoolClient, id: string): Promise<TechnicalReview | null> {
    const query = 'SELECT * FROM enquiry_technical_reviews WHERE id = $1';
    const result = await client.query<ReviewRow>(query, [id]);
    return result.rows.length > 0 ? mapRow(result.rows[0]) : null;
  }

  async listByEnquiry(client: PoolClient, enquiryId: string): Promise<TechnicalReview[]> {
    const query = `
      SELECT * FROM enquiry_technical_reviews 
      WHERE enquiry_id = $1 
      ORDER BY review_date DESC
    `;
    const result = await client.query<ReviewRow>(query, [enquiryId]);
    return result.rows.map(mapRow);
  }

  async findLatestReview(client: PoolClient, enquiryId: string): Promise<TechnicalReview | null> {
    const query = `
      SELECT * FROM enquiry_technical_reviews 
      WHERE enquiry_id = $1 
      ORDER BY review_date DESC 
      LIMIT 1
    `;
    const result = await client.query<ReviewRow>(query, [enquiryId]);
    return result.rows.length > 0 ? mapRow(result.rows[0]) : null;
  }

  async update(
    client: PoolClient,
    id: string,
    updates: Partial<TechnicalReview>,
  ): Promise<TechnicalReview | null> {
    const fields: string[] = [];
    const values: unknown[] = [id];
    let idx = 2;

    if (updates.reviewStatus !== undefined) {
      fields.push(`review_status = $${idx++}`);
      values.push(updates.reviewStatus);
    }
    if (updates.technicalObservations !== undefined) {
      fields.push(`technical_observations = $${idx++}`);
      values.push(updates.technicalObservations);
    }
    if (updates.feasibilityAssessment !== undefined) {
      fields.push(`feasibility_assessment = $${idx++}`);
      values.push(updates.feasibilityAssessment);
    }
    if (updates.missingInformation !== undefined) {
      fields.push(`missing_information = $${idx++}`);
      values.push(updates.missingInformation);
    }
    if (updates.outcome !== undefined) {
      fields.push(`outcome = $${idx++}`);
      values.push(updates.outcome);
    }

    if (fields.length === 0) {
      return this.findById(client, id);
    }

    fields.push('updated_at = CURRENT_TIMESTAMP');
    const query = `
      UPDATE enquiry_technical_reviews 
      SET ${fields.join(', ')} 
      WHERE id = $1 
      RETURNING *
    `;
    const result = await client.query<ReviewRow>(query, values);
    return result.rows.length > 0 ? mapRow(result.rows[0]) : null;
  }
}
