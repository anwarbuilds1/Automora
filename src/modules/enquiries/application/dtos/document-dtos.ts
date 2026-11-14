import { z } from 'zod';

export const documentTypeSchema = z.enum([
  'TENDER_RFQ',
  'PID_DRAWING',
  'ELECTRICAL_SCHEMATIC',
  'DATASHEET',
  'SITE_PHOTOS',
  'COMMERCIAL_TERMS',
  'OTHER',
]);

export const requestUploadUrlSchema = z.object({
  fileName: z.string().min(1, 'File name is required').max(255),
  documentType: documentTypeSchema.default('OTHER'),
  mimeType: z.string().min(1, 'MIME type is required').max(100),
  fileSizeBytes: z.number().positive('File size must be positive'),
});

export const recordDocumentMetadataSchema = z.object({
  documentName: z.string().min(1).max(255),
  documentType: documentTypeSchema.default('OTHER'),
  storageReference: z.string().min(1).max(500),
  mimeType: z.string().min(1).max(100),
  fileSizeBytes: z.number().positive(),
  version: z.number().int().positive().default(1),
});

export type RequestUploadUrlDto = z.infer<typeof requestUploadUrlSchema>;
export type RecordDocumentMetadataDto = z.infer<typeof recordDocumentMetadataSchema>;
