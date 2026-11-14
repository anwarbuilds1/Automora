export interface QuotationActivityProps {
  id: string;
  organizationId: string;
  quotationId: string;
  quotationVersionId?: string | null;
  activityType: string;
  actorId?: string | null;
  description: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

export class QuotationActivity {
  readonly id: string;
  readonly organizationId: string;
  readonly quotationId: string;
  readonly quotationVersionId: string | null;
  readonly activityType: string;
  readonly actorId: string | null;
  readonly description: string;
  readonly metadata: Record<string, unknown>;
  readonly createdAt: Date;

  constructor(props: QuotationActivityProps) {
    this.id = props.id;
    this.organizationId = props.organizationId;
    this.quotationId = props.quotationId;
    this.quotationVersionId = props.quotationVersionId ?? null;
    this.activityType = props.activityType;
    this.actorId = props.actorId ?? null;
    this.description = props.description;
    this.metadata = props.metadata ?? {};
    this.createdAt = props.createdAt;
  }
}
