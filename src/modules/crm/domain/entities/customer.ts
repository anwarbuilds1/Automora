export type CustomerType = 'PROSPECT' | 'END_USER' | 'OEM' | 'SYSTEM_INTEGRATOR' | 'DISTRIBUTOR';

export type CustomerStatus = 'ACTIVE' | 'INACTIVE' | 'BLOCKED' | 'ARCHIVED';

export interface Address {
  street?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export interface Customer {
  id: string;
  organizationId: string;
  name: string;
  code?: string | null;
  customerType: CustomerType;
  industry?: string | null;
  gstin?: string | null;
  pan?: string | null;
  billingAddress: Address;
  shippingAddress: Address;
  status: CustomerStatus;
  notes?: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}
