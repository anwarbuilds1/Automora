export type DocumentType =
  | 'TENDER_RFQ'
  | 'PID_DRAWING'
  | 'ELECTRICAL_SCHEMATIC'
  | 'DATASHEET'
  | 'SITE_PHOTOS'
  | 'COMMERCIAL_TERMS'
  | 'OTHER';

export interface EnquiryDocument {
  id: string;
  organizationId: string;
  enquiryId: string;
  documentName: string;
  documentType: DocumentType;
  storageReference: string;
  mimeType: string;
  fileSizeBytes: number;
  uploadedBy?: string | null;
  version: number;
  createdAt: Date;
}
