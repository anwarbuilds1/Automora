export type RequirementStatus =
  'SPECIFIED' | 'FEASIBLE' | 'NOT_FEASIBLE' | 'NEEDS_CLARIFICATION' | 'DEVIATION_ACCEPTED';

export type RequirementDataType = 'STRING' | 'NUMBER' | 'BOOLEAN' | 'RANGE' | 'ENUM';

export interface EnquiryRequirement {
  id: string;
  organizationId: string;
  enquiryId: string;
  title: string;
  description?: string | null;
  technicalParameter: string;
  requiredValue: string;
  unit?: string | null;
  dataType: RequirementDataType;
  isMandatory: boolean;
  sourceReference?: string | null;
  remarks?: string | null;
  status: RequirementStatus;
  createdAt: Date;
  updatedAt: Date;
}
