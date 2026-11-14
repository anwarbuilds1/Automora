export type SupplierType =
  | 'OEM_MANUFACTURER'
  | 'AUTHORIZED_DISTRIBUTOR'
  | 'PANEL_SHOP'
  | 'FABRICATOR'
  | 'LOGISTICS_PROVIDER';

export type SupplierStatus = 'ACTIVE' | 'INACTIVE' | 'BLOCKED';

export interface Supplier {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  supplierType: SupplierType;
  taxId: string | null;
  currency: string;
  paymentTerms: string;
  status: SupplierStatus;
  rating: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface SupplierContact {
  id: string;
  organizationId: string;
  supplierId: string;
  name: string;
  designation: string | null;
  department: string | null;
  email: string | null;
  phone: string | null;
  isPrimary: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}
