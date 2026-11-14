import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { PostgresEnquiryRepository } from '../../infrastructure/repositories/postgres-enquiry-repository';
import { PostgresDocumentRepository } from '../../infrastructure/repositories/postgres-document-repository';
import { PostgresEnquiryActivityRepository } from '../../infrastructure/repositories/postgres-enquiry-activity-repository';
import { IObjectStorageService } from '../../domain/services/object-storage-service';
import { EnquiryDocument } from '../../domain/entities/document';
import {
  RequestUploadUrlDto,
  requestUploadUrlSchema,
  RecordDocumentMetadataDto,
  recordDocumentMetadataSchema,
} from '../dtos/document-dtos';

export class DocumentService {
  constructor(
    private readonly documentRepo: PostgresDocumentRepository,
    private readonly enquiryRepo: PostgresEnquiryRepository,
    private readonly activityRepo: PostgresEnquiryActivityRepository,
    private readonly storageService: IObjectStorageService,
    private readonly pool: Pool,
  ) {}

  async requestUploadUrl(tenantId: string, enquiryId: string, dto: RequestUploadUrlDto) {
    const validated = requestUploadUrlSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const enquiry = await this.enquiryRepo.findById(client, enquiryId);
        if (!enquiry) {
          throw new NotFoundError(`Enquiry with ID '${enquiryId}' was not found.`);
        }

        return this.storageService.generateUploadUrl(
          tenantId,
          enquiryId,
          validated.fileName,
          validated.mimeType,
        );
      },
      { pool: this.pool },
    );
  }

  async recordDocumentMetadata(
    tenantId: string,
    actorId: string,
    enquiryId: string,
    dto: RecordDocumentMetadataDto,
  ): Promise<EnquiryDocument> {
    const validated = recordDocumentMetadataSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const enquiry = await this.enquiryRepo.findById(client, enquiryId);
        if (!enquiry) {
          throw new NotFoundError(`Enquiry with ID '${enquiryId}' was not found.`);
        }

        const doc = await this.documentRepo.create(client, {
          organizationId: tenantId,
          enquiryId,
          documentName: validated.documentName,
          documentType: validated.documentType,
          storageReference: validated.storageReference,
          mimeType: validated.mimeType,
          fileSizeBytes: validated.fileSizeBytes,
          uploadedBy: actorId,
          version: validated.version,
        });

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          enquiryId,
          actorId,
          activityType: 'enquiry:document_uploaded',
          description: `Document '${doc.documentName}' attached to enquiry`,
          metadata: { documentId: doc.id, storageReference: doc.storageReference },
        });

        return doc;
      },
      { pool: this.pool },
    );
  }

  async generateDownloadUrl(tenantId: string, documentId: string) {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const doc = await this.documentRepo.findById(client, documentId);
        if (!doc) {
          throw new NotFoundError(`Document with ID '${documentId}' was not found.`);
        }

        return this.storageService.generateDownloadUrl(doc.storageReference);
      },
      { pool: this.pool },
    );
  }

  async listDocumentsByEnquiry(tenantId: string, enquiryId: string): Promise<EnquiryDocument[]> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.documentRepo.listByEnquiry(client, enquiryId);
      },
      { pool: this.pool },
    );
  }
}
