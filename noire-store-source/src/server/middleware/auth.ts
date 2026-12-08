import { eq } from 'drizzle-orm';
import type { NextFunction, Request, Response } from 'express';
import { db } from '../../db/index.ts';
import {
  adminPermissions,
  adminRolePermissions,
  adminRoles,
  adminSessions,
  administrators,
  customerSessions,
  customers,
} from '../../db/schema.ts';
import { hashToken } from '../security.ts';

export const CUSTOMER_SESSION_COOKIE = 'noire_customer_session';
export const ADMIN_SESSION_COOKIE = 'noire_admin_session';

export interface AuthenticatedCustomer {
  id: number;
  mobile: string;
  fullName: string;
  email: string | null;
}

export interface AuthenticatedAdmin {
  id: number;
  username: string;
  fullName: string;
  mobile: string;
  roleId: number;
  roleSlug: string;
  roleNameFa: string;
  isPrimary: boolean;
  permissions: string[];
}

declare global {
  namespace Express {
    interface Request {
      customer?: AuthenticatedCustomer | null;
      admin?: AuthenticatedAdmin | null;
    }
  }
}

export function attachAuthContext(req: Request, _res: Response, next: NextFunction) {
  const nowMs = Date.now();

  // 1. Customer session
  const custToken = req.cookies?.[CUSTOMER_SESSION_COOKIE];
  if (typeof custToken === 'string' && custToken.length >= 16) {
    const tokenHash = hashToken(custToken);
    const session = db
      .select()
      .from(customerSessions)
      .where(eq(customerSessions.tokenHash, tokenHash))
      .get();
    if (session && Date.parse(session.expiresAt) > nowMs) {
      const cust = db
        .select()
        .from(customers)
        .where(eq(customers.id, session.customerId))
        .get();
      if (cust && cust.isActive) {
        req.customer = {
          id: cust.id,
          mobile: cust.mobile,
          fullName: cust.fullName,
          email: cust.email,
        };
      }
    }
  }

  // 2. Admin session
  const adminToken = req.cookies?.[ADMIN_SESSION_COOKIE];
  if (typeof adminToken === 'string' && adminToken.length >= 16) {
    const tokenHash = hashToken(adminToken);
    const session = db
      .select()
      .from(adminSessions)
      .where(eq(adminSessions.tokenHash, tokenHash))
      .get();
    if (session && Date.parse(session.expiresAt) > nowMs) {
      const adm = db
        .select()
        .from(administrators)
        .where(eq(administrators.id, session.adminId))
        .get();
      if (adm && adm.isActive) {
        const role = db
          .select()
          .from(adminRoles)
          .where(eq(adminRoles.id, adm.roleId))
          .get();
        if (role) {
          const rolePerms = db
            .select()
            .from(adminRolePermissions)
            .where(eq(adminRolePermissions.roleId, role.id))
            .all();
          const allPerms = db.select().from(adminPermissions).all();
          const permMap = new Map(allPerms.map((p) => [p.id, p.code]));
          const permCodes = adm.isPrimary
            ? allPerms.map((p) => p.code)
            : rolePerms.map((rp) => permMap.get(rp.permissionId)).filter((c): c is string => Boolean(c));

          req.admin = {
            id: adm.id,
            username: adm.username,
            fullName: adm.fullName,
            mobile: adm.mobile,
            roleId: role.id,
            roleSlug: role.slug,
            roleNameFa: role.nameFa,
            isPrimary: adm.isPrimary,
            permissions: permCodes,
          };
        }
      }
    }
  }

  next();
}

export function requireCustomer(req: Request, res: Response, next: NextFunction) {
  if (!req.customer) {
    return res.status(401).json({
      error: 'برای ادامه این بخش لطفاً ابتدا وارد حساب کاربری خود شوید یا ثبت‌نام کنید.',
      code: 'AUTH_REQUIRED',
    });
  }
  return next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.admin) {
    return res.status(401).json({
      error: 'احراز هویت مدیر انجام نشده است.',
      code: 'ADMIN_AUTH_REQUIRED',
    });
  }
  return next();
}

export function requireAdminPermission(permissionCode: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.admin) {
      return res.status(401).json({
        error: 'احراز هویت مدیر انجام نشده است.',
        code: 'ADMIN_AUTH_REQUIRED',
      });
    }
    if (req.admin.isPrimary || req.admin.permissions.includes(permissionCode)) {
      return next();
    }
    return res.status(403).json({
      error: 'شما مجوز لازم برای انجام این عملیات را ندارید.',
      code: 'FORBIDDEN',
    });
  };
}
