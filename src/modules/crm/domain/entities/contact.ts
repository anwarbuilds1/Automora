export type ContactStatus = 'ACTIVE' | 'INACTIVE';

export interface Contact {
  id: string;
  organizationId: string;
  customerId: string;
  firstName: string;
  lastName: string;
  designation?: string | null;
  department?: string | null;
  email?: string | null;
  phone?: string | null;
  mobile?: string | null;
  isPrimary: boolean;
  status: ContactStatus;
  notes?: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}
