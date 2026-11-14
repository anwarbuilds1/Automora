import { PoolClient } from 'pg';
import { ValidationError } from '../../../../shared/errors/validation-error';

export async function verifyActiveMembership(
  client: PoolClient,
  membershipId: string,
): Promise<void> {
  const res = await client.query(
    "SELECT id FROM organization_memberships WHERE id = $1 AND status = 'ACTIVE'",
    [membershipId],
  );
  if (res.rows.length === 0) {
    throw new ValidationError(
      `Assigned employee membership '${membershipId}' not found or inactive in organization.`,
    );
  }
}
