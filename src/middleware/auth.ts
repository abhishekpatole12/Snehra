import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq, sql } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

export type UserRole = 'SUPER_ADMIN' | 'COMPANY_OWNER' | 'EMPLOYEE';

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  isActive: boolean;
  permissions: string[];
  branchId: number | null;
}

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  dbUser?: DbUser;
}

export async function resolveOrSyncUser(decoded: DecodedIdToken): Promise<DbUser | null> {
  const email = (decoded.email ?? '').toLowerCase().trim();
  const displayName = decoded.name ?? '';

  try {
    // Check if an account already exists by uid or invited email
    const existingByUid = await db
      .select()
      .from(users)
      .where(eq(users.uid, decoded.uid))
      .limit(1);

    if (existingByUid.length > 0) {
      const record = existingByUid[0];
      await db
        .update(users)
        .set({ lastLoginAt: new Date(), updatedAt: new Date() })
        .where(eq(users.id, record.id));
      return {
        id: record.id,
        uid: record.uid,
        email: record.email,
        displayName: record.displayName || displayName,
        role: record.role as UserRole,
        isActive: record.isActive,
        permissions: record.permissions ?? [],
        branchId: record.branchId ?? null,
      };
    }

    if (email) {
      const existingByEmail = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);
      if (existingByEmail.length > 0) {
        const record = existingByEmail[0];
        const [updated] = await db
          .update(users)
          .set({
            uid: decoded.uid,
            displayName: record.displayName || displayName,
            lastLoginAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(users.id, record.id))
          .returning();
        return {
          id: updated.id,
          uid: updated.uid,
          email: updated.email,
          displayName: updated.displayName,
          role: updated.role as UserRole,
          isActive: updated.isActive,
          permissions: updated.permissions ?? [],
          branchId: updated.branchId ?? null,
        };
      }
    }

    // Bootstrap first SUPER_ADMIN strictly if no SUPER_ADMIN exists yet OR matches configured env email
    const configuredOwnerEmail = (process.env['SUPER_ADMIN_EMAIL'] ?? '').toLowerCase().trim();
    const superAdminCountRes = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(eq(users.role, 'SUPER_ADMIN'));
    const hasSuperAdmin = (superAdminCountRes[0]?.count ?? 0) > 0;

    if (!hasSuperAdmin || (configuredOwnerEmail && email === configuredOwnerEmail)) {
      const [created] = await db
        .insert(users)
        .values({
          uid: decoded.uid,
          email: email || `${decoded.uid}@placeholder.local`,
          displayName: displayName || 'Primary Owner',
          role: 'SUPER_ADMIN',
          isActive: true,
          permissions: ['ALL'],
          lastLoginAt: new Date(),
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: { lastLoginAt: new Date(), updatedAt: new Date() },
        })
        .returning();

      return {
        id: created.id,
        uid: created.uid,
        email: created.email,
        displayName: created.displayName,
        role: created.role as UserRole,
        isActive: created.isActive,
        permissions: created.permissions ?? [],
        branchId: created.branchId ?? null,
      };
    }

    return null;
  } catch (error) {
    console.error('User sync error:', error);
    throw new Error('Failed to verify account access.', { cause: error });
  }
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is empty.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUser = decoded;
    const dbUser = await resolveOrSyncUser(decoded);
    if (!dbUser) {
      res.status(403).json({
        error:
          'This account does not have administration access. Contact the Primary Owner to be invited.',
      });
      return;
    }
    if (!dbUser.isActive) {
      res.status(403).json({ error: 'This account has been disabled.' });
      return;
    }
    req.dbUser = dbUser;
    next();
  } catch (error) {
    console.error('Token verification failed:', error);
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
};

export const requireRole = (allowed: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.dbUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowed.includes(req.dbUser.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this action.' });
      return;
    }
    next();
  };
};
