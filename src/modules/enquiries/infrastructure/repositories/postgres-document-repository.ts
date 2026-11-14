import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import { EnquiryDocument, DocumentType } from '../../domain/entities/document';

interface DocumentRow {
  id: string;
  organization_id: string;
  enquiry_id: string;
  document_name: string;
  document_type: string;
  storage_reference: string;
  mime_type: string;
  file_size_bytes: string | number;
  uploaded_by: string | null;
  version: number;
  created_at: Date;
}

function mapRow(row: DocumentRow): EnquiryDocument {
  return {
    id: row.id,
    organizationId: row.organization_id,
    enquiryId: row.enquiry_id,
    documentName: row.document_name,
    documentType: row.document_type as DocumentType,
    storageReference: row.storage_reference,
    mimeType: row.mime_type,
    fileSizeBytes:
      typeof row.file_size_bytes === 'string'
        ? parseInt(row.file_size_bytes, 10)
        : row.file_size_bytes,
    uploadedBy: row.uploaded_by,
    version: row.version,
    createdAt: row.created_at,
  };
}

export class PostgresDocumentRepository {
  async create(
    client: PoolClient,
    doc: Omit<EnquiryDocument, 'id' | 'createdAt'>,
    id?: string,
  ): Promise<EnquiryDocument> {
    const documentId = id ?? randomUUID();
    const query = `
      INSERT INTO enquiry_documents (
        id, organization_id, enquiry_id, document_name, document_type,
        storage_reference, mime_type, file_size_bytes, uploaded_by, version
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `;
    const values = [
      documentId,
      doc.organizationId,
      doc.enquiryId,
      doc.documentName,
      doc.documentType ?? 'OTHER',
      doc.storageReference,
      doc.mimeType,
      doc.fileSizeBytes,
      doc.uploadedBy ?? null,
      doc.version ?? 1,
    ];

    const result = await client.query<DocumentRow>(query, values);
    return mapRow(result.rows[0]);
  }

  async findById(client: PoolClient, id: string): Promise<EnquiryDocument | null> {
    const query = 'SELECT * FROM enquiry_documents WHERE id = $1';
    const result = await client.query<DocumentRow>(query, [id]);
    return result.rows.length > 0 ? mapRow(result.rows[0]) : null;
  }

  async listByEnquiry(client: PoolClient, enquiryId: string): Promise<EnquiryDocument[]> {
    const query = `
      SELECT * FROM enquiry_documents 
      WHERE enquiry_id = $1 
      ORDER BY created_at DESC
    `;
    const result = await client.query<DocumentRow>(query, [enquiryId]);
    return result.rows.map(mapRow);
  }

  async delete(client: PoolClient, id: string): Promise<boolean> {
    const query = 'DELETE FROM enquiry_documents WHERE id = $1';
    const result = await client.query(query, [id]);
    return (result.rowCount ?? 0) > 0;
  }
}
