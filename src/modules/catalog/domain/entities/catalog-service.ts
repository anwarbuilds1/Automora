export type ServiceType =
  | 'ENGINEERING'
  | 'DESIGN'
  | 'FABRICATION'
  | 'TESTING_FAT_SAT'
  | 'INSTALLATION'
  | 'COMMISSIONING'
  | 'TRAINING'
  | 'MAINTENANCE_AMC';

export interface CatalogService {
  id: string;
  organizationId: string;
  serviceCode: string;
  name: string;
  serviceType: ServiceType;
  description: string | null;
  unitOfMeasure: string;
  standardHourlyRate: string;
  currency: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface ServiceRateHistory {
  id: string;
  organizationId: string;
  serviceId: string;
  previousRate: string;
  newRate: string;
  currency: string;
  changeReason: string | null;
  changedBy: string | null;
  effectiveDate: Date;
  createdAt: Date;
}
