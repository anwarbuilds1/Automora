export type EnquiryActivityType =
  | 'enquiry:created'
  | 'enquiry:updated'
  | 'enquiry:reviewer_assigned'
  | 'enquiry:submitted_for_review'
  | 'enquiry:review_recorded'
  | 'enquiry:clarification_raised'
  | 'enquiry:clarification_answered'
  | 'enquiry:requirement_added'
  | 'enquiry:document_uploaded'
  | 'enquiry:status_changed'
  | 'enquiry:quotation_ready'
  | 'enquiry:archived';

export interface EnquiryActivity {
  id: string;
  organizationId: string;
  enquiryId: string;
  actorId?: string | null;
  activityType: EnquiryActivityType | string;
  description: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
}
