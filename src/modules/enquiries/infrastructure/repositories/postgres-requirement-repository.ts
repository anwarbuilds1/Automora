import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import {
  EnquiryRequirement,
  RequirementDataType,
  RequirementStatus,
} from '../../domain/entities/requirement';

interface RequirementRow {
  id: string;
  organization_id: string;
  enquiry_id: string;
  title: string;
  description: string | null;
  technical_parameter: string;
  required_value: string;
  unit: string | null;
  data_type: string;
  is_mandatory: boolean;
  source_reference: string | null;
  remarks: string | null;
  status: string;
  created_at: Date;
  updated_at: Date;
}

function mapRow(row: RequirementRow): EnquiryRequirement {
  return {
    id: row.id,
    organizationId: row.organization_id,
    enquiryId: row.enquiry_id,
    title: row.title,
    description: row.description,
    technicalParameter: row.technical_parameter,
    requiredValue: row.required_value,
    unit: row.unit,
    dataType: row.data_type as RequirementDataType,
    isMandatory: row.is_mandatory,
    sourceReference: row.source_reference,
    remarks: row.remarks,
    status: row.status as RequirementStatus,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class PostgresRequirementRepository {
  async create(
    client: PoolClient,
    req: Omit<EnquiryRequirement, 'id' | 'createdAt' | 'updatedAt'>,
    id?: string,
  ): Promise<EnquiryRequirement> {
    const requirementId = id ?? randomUUID();
    const query = `
      INSERT INTO enquiry_requirements (
        id, organization_id, enquiry_id, title, description,
        technical_parameter, required_value, unit, data_type,
        is_mandatory, source_reference, remarks, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *
    `;
    const values = [
      requirementId,
      req.organizationId,
      req.enquiryId,
      req.title,
      req.description ?? null,
      req.technicalParameter,
      req.requiredValue,
      req.unit ?? null,
      req.dataType ?? 'STRING',
      req.isMandatory ?? true,
      req.sourceReference ?? null,
      req.remarks ?? null,
      req.status ?? 'SPECIFIED',
    ];

    const result = await client.query<RequirementRow>(query, values);
    return mapRow(result.rows[0]);
  }

  async findById(client: PoolClient, id: string): Promise<EnquiryRequirement | null> {
    const query = 'SELECT * FROM enquiry_requirements WHERE id = $1';
    const result = await client.query<RequirementRow>(query, [id]);
    return result.rows.length > 0 ? mapRow(result.rows[0]) : null;
  }

  async listByEnquiry(client: PoolClient, enquiryId: string): Promise<EnquiryRequirement[]> {
    const query = `
      SELECT * FROM enquiry_requirements 
      WHERE enquiry_id = $1 
      ORDER BY is_mandatory DESC, title ASC
    `;
    const result = await client.query<RequirementRow>(query, [enquiryId]);
    return result.rows.map(mapRow);
  }

  async update(
    client: PoolClient,
    id: string,
    updates: Partial<EnquiryRequirement>,
  ): Promise<EnquiryRequirement | null> {
    const fields: string[] = [];
    const values: unknown[] = [id];
    let idx = 2;

    const columnMap: Record<string, string> = {
      title: 'title',
      description: 'description',
      technicalParameter: 'technical_parameter',
      requiredValue: 'required_value',
      unit: 'unit',
      dataType: 'data_type',
      isMandatory: 'is_mandatory',
      sourceReference: 'source_reference',
      remarks: 'remarks',
      status: 'status',
    };

    for (const [key, col] of Object.entries(columnMap)) {
      if ((updates as Record<string, unknown>)[key] !== undefined) {
        fields.push(`${col} = $${idx++}`);
        values.push((updates as Record<string, unknown>)[key]);
      }
    }

    if (fields.length === 0) {
      return this.findById(client, id);
    }

    fields.push('updated_at = CURRENT_TIMESTAMP');
    const query = `
      UPDATE enquiry_requirements 
      SET ${fields.join(', ')} 
      WHERE id = $1 
      RETURNING *
    `;
    const result = await client.query<RequirementRow>(query, values);
    return result.rows.length > 0 ? mapRow(result.rows[0]) : null;
  }

  async delete(client: PoolClient, id: string): Promise<boolean> {
    const query = 'DELETE FROM enquiry_requirements WHERE id = $1';
    const result = await client.query(query, [id]);
    return (result.rowCount ?? 0) > 0;
  }
}
