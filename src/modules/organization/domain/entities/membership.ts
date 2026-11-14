export type MembershipStatus = 'ACTIVE' | 'INVITED' | 'SUSPENDED';

export interface OrganizationMembership {
  id: string;
  organizationId: string;
  userId: string;
  status: MembershipStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface MemberDetail {
  membershipId: string;
  organizationId: string;
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  status: MembershipStatus;
  roles: string[];
  joinedAt: Date;
}
