import { db } from '../db/index.ts';
import { auditLogs } from '../db/schema.ts';
import type { AuthRequest } from '../middleware/auth.ts';

export async function logAudit(params: {
  req?: AuthRequest;
  actorId?: number | null;
  actorEmail?: string;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId?: string | number;
  summary: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    const actor = params.req?.dbUser;
    const forwarded = params.req?.headers['x-forwarded-for'];
    const ip = Array.isArray(forwarded)
      ? forwarded[0]
      : typeof forwarded === 'string'
        ? forwarded.split(',')[0].trim()
        : params.req?.ip ?? '';

    await db.insert(auditLogs).values({
      actorId: params.actorId ?? actor?.id ?? null,
      actorEmail: params.actorEmail ?? actor?.email ?? 'system',
      actorRole: params.actorRole ?? actor?.role ?? 'SYSTEM',
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId !== undefined ? String(params.entityId) : '',
      summary: params.summary,
      metadata: params.metadata ?? {},
      ipAddress: ip,
    });
  } catch (err) {
    console.error('Audit log write failed:', err);
  }
}
