export type EnquiryPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type EnquiryStatus =
  | 'RECEIVED'
  | 'UNDER_REVIEW'
  | 'CLARIFICATION_REQUIRED'
  | 'TECHNICALLY_ACCEPTED'
  | 'TECHNICALLY_REJECTED'
  | 'ON_HOLD'
  | 'QUOTATION_READY'
  | 'CLOSED';

export type EnquirySource =
  'DIRECT' | 'EMAIL' | 'PORTAL' | 'TENDER_PORTAL' | 'EXISTING_CUSTOMER' | 'LEAD_CONVERSION';

export interface PlantSiteInfo {
  plantName?: string;
  location?: string;
  ambientTemperature?: string;
  hazardousAreaZone?: string;
  powerSupply?: string;
  environmentalConstraints?: string;
  [key: string]: unknown;
}

export interface TechnicalEnquiry {
  id: string;
  organizationId: string;
  enquiryNumber: string;
  customerId: string;
  contactId?: string | null;
  leadId?: string | null;
  source: EnquirySource;
  title: string;
  description?: string | null;
  applicationType?: string | null;
  plantSiteInfo: PlantSiteInfo;
  priority: EnquiryPriority;
  receivedDate: Date;
  requiredDeliveryDate?: Date | null;
  salesOwnerId?: string | null;
  technicalReviewerId?: string | null;
  status: EnquiryStatus;
  rejectionReason?: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}
