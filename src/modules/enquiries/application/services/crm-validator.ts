import { ValidationError } from '../../../../shared/errors/validation-error';
import { CrmModule } from '../../../crm';

export async function validateCrmReferences(
  crmModule: CrmModule,
  tenantId: string,
  customerId: string,
  contactId?: string | null,
  leadId?: string | null,
): Promise<void> {
  await crmModule.customerService.getCustomer(tenantId, customerId);

  if (contactId) {
    const contact = await crmModule.contactService.getContact(tenantId, contactId);
    if (contact.customerId !== customerId) {
      throw new ValidationError(
        `Contact '${contactId}' does not belong to customer '${customerId}'.`,
      );
    }
  }

  if (leadId) {
    await crmModule.leadService.getLead(tenantId, leadId);
  }
}
