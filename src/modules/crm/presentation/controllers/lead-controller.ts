import { LeadService } from '../../application/services/lead-service';
import { FollowUpService } from '../../application/services/follow-up-service';
import { ActivityService } from '../../application/services/activity-service';
import { RbacGuard, TenantRequest } from '../../../../modules/organization';
import {
  CreateLeadDto,
  UpdateLeadDto,
  TransitionLeadStatusDto,
  AssignLeadDto,
  ScheduleFollowUpDto,
  CompleteFollowUpDto,
} from '../../application/dtos/lead-dtos';

export class LeadController {
  constructor(
    private readonly leadService: LeadService,
    private readonly followUpService: FollowUpService,
    private readonly activityService: ActivityService,
  ) {}

  async createLead(req: TenantRequest, body: CreateLeadDto) {
    RbacGuard.assertPermission(req, 'lead:create');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const lead = await this.leadService.createLead(tenantId, actorId, body);
    return { success: true, data: lead };
  }

  async updateLead(req: TenantRequest, leadId: string, body: UpdateLeadDto) {
    RbacGuard.assertPermission(req, 'lead:update');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const updated = await this.leadService.updateLead(tenantId, actorId, leadId, body);
    return { success: true, data: updated };
  }

  async getLead(req: TenantRequest, leadId: string) {
    RbacGuard.assertPermission(req, 'lead:read');
    const tenantId = req.tenant!.id;
    const result = await this.leadService.getLead(tenantId, leadId);
    const followUps = await this.followUpService.listFollowUpsByLead(tenantId, leadId);
    return { success: true, data: { ...result, followUps } };
  }

  async listLeads(
    req: TenantRequest,
    query?: {
      status?: string;
      priority?: string;
      assignedTo?: string;
      search?: string;
      limit?: number;
      offset?: number;
    },
  ) {
    RbacGuard.assertPermission(req, 'lead:read');
    const tenantId = req.tenant!.id;
    const result = await this.leadService.listLeads(tenantId, query);
    return { success: true, data: result.items, total: result.total };
  }

  async assignLead(req: TenantRequest, leadId: string, body: AssignLeadDto) {
    RbacGuard.assertPermission(req, 'lead:assign');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const updated = await this.leadService.assignLead(tenantId, actorId, leadId, body);
    return { success: true, data: updated };
  }

  async transitionStatus(req: TenantRequest, leadId: string, body: TransitionLeadStatusDto) {
    RbacGuard.assertPermission(req, 'lead:update');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const updated = await this.leadService.transitionStatus(tenantId, actorId, leadId, body);
    return { success: true, data: updated };
  }

  async scheduleFollowUp(req: TenantRequest, leadId: string, body: ScheduleFollowUpDto) {
    RbacGuard.assertPermission(req, 'lead:update');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const followUp = await this.followUpService.scheduleFollowUp(tenantId, actorId, leadId, body);
    return { success: true, data: followUp };
  }

  async completeFollowUp(req: TenantRequest, followUpId: string, body: CompleteFollowUpDto) {
    RbacGuard.assertPermission(req, 'lead:update');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const completed = await this.followUpService.completeFollowUp(
      tenantId,
      actorId,
      followUpId,
      body,
    );
    return { success: true, data: completed };
  }

  async getTimeline(req: TenantRequest, limit = 50) {
    RbacGuard.assertPermission(req, 'activity:read');
    const tenantId = req.tenant!.id;
    const activities = await this.activityService.getTimeline(tenantId, limit);
    return { success: true, data: activities };
  }
}
