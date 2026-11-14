export type QuotationStatus =
  'DRAFT' | 'UNDER_REVIEW' | 'APPROVED' | 'SENT' | 'REVISED' | 'WON' | 'LOST' | 'CANCELLED';

export interface QuotationProps {
  id: string;
  organizationId: string;
  quotationNumber: string;
  customerId: string;
  contactId: string;
  enquiryId?: string | null;
  leadId?: string | null;
  currentVersionId?: string | null;
  currentVersionNumber: number;
  status: QuotationStatus;
  createdBy?: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

export class Quotation {
  readonly id: string;
  readonly organizationId: string;
  readonly quotationNumber: string;
  readonly customerId: string;
  readonly contactId: string;
  readonly enquiryId: string | null;
  readonly leadId: string | null;
  readonly currentVersionId: string | null;
  readonly currentVersionNumber: number;
  readonly status: QuotationStatus;
  readonly createdBy: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly deletedAt: Date | null;

  constructor(props: QuotationProps) {
    this.id = props.id;
    this.organizationId = props.organizationId;
    this.quotationNumber = props.quotationNumber;
    this.customerId = props.customerId;
    this.contactId = props.contactId;
    this.enquiryId = props.enquiryId ?? null;
    this.leadId = props.leadId ?? null;
    this.currentVersionId = props.currentVersionId ?? null;
    this.currentVersionNumber = props.currentVersionNumber;
    this.status = props.status;
    this.createdBy = props.createdBy ?? null;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.deletedAt = props.deletedAt ?? null;
  }
}
