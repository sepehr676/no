import React, { useState } from 'react';
import { ShieldCheck, UserPlus } from 'lucide-react';
import { apiFetch, ApiError } from '../../lib/api.ts';
import type { AdminProfile } from '../../lib/types.ts';
import { formatJalaliDate, toPersianDigits } from '../../shared/jalali.ts';

export interface AdminUserItem {
  id: number;
  username: string;
  fullName: string;
  mobile: string;
  roleId: number;
  isPrimary: boolean;
  isActive: boolean;
  lastLoginAt: string | null;
}

export interface AdminRoleItem {
  id: number;
  slug: string;
  nameFa: string;
  descriptionFa: string;
  permissionIds: number[];
}

export interface AdminPermItem {
  id: number;
  code: string;
  labelFa: string;
  groupFa: string;
}

export function AdminTeamSection({
  currentAdmin,
  admins,
  roles,
  permissions,
  onRefresh,
  notify,
}: {
  currentAdmin: AdminProfile;
  admins: AdminUserItem[];
  roles: AdminRoleItem[];
  permissions: AdminPermItem[];
  onRefresh: () => Promise<void>;
  notify: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
}) {
  const secondaryRoles = roles.filter((r) => r.slug !== 'primary_admin');
  const [newAdm, setNewAdm] = useState({
    username: '',
    fullName: '',
    mobile: '',
    password: '',
    roleId: secondaryRoles[0]?.id || 2,
  });

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/team/admins', {
        method: 'POST',
        body: JSON.stringify({ ...newAdm, roleId: Number(newAdm.roleId) }),
      });
      notify('مدیر جدید با موفقیت اضافه شد.', 'success');
      setNewAdm({
        username: '',
        fullName: '',
        mobile: '',
        password: '',
        roleId: secondaryRoles[0]?.id || 2,
      });
      await onRefresh();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'ایجاد مدیر انجام نشد.', 'error');
    }
  };

  const handleTogglePerm = async (role: AdminRoleItem, permId: number) => {
    if (!currentAdmin.isPrimary) return;
    const has = role.permissionIds.includes(permId);
    const nextIds = has
      ? role.permissionIds.filter((id) => id !== permId)
      : [...role.permissionIds, permId];
    try {
      await apiFetch(`/api/admin/team/roles/${role.id}/permissions`, {
        method: 'PATCH',
        body: JSON.stringify({ permissionIds: nextIds }),
      });
      notify('مجوزهای نقش به‌روزرسانی شد.', 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'تغییر مجوز انجام نشد.', 'error');
    }
  };

  return (
    <div className="space-y-8">
      {/* Create Secondary Admin */}
      <form
        onSubmit={handleAddAdmin}
        className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-[#B5945B]" />
          <h3 className="text-sm font-semibold text-[#121110]">افزودن مدیر جدید</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            dir="ltr"
            required
            value={newAdm.username}
            onChange={(e) => setNewAdm({ ...newAdm, username: e.target.value })}
            placeholder="username"
            className="px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-xs text-left"
          />
          <input
            type="text"
            required
            value={newAdm.fullName}
            onChange={(e) => setNewAdm({ ...newAdm, fullName: e.target.value })}
            placeholder="نام و نام خانوادگی"
            className="px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-xs"
          />
          <input
            type="tel"
            dir="ltr"
            required
            value={newAdm.mobile}
            onChange={(e) => setNewAdm({ ...newAdm, mobile: e.target.value })}
            placeholder="0912..."
            className="px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-xs text-left tabular-nums"
          />
          <input
            type="password"
            required
            minLength={8}
            value={newAdm.password}
            onChange={(e) => setNewAdm({ ...newAdm, password: e.target.value })}
            placeholder="رمز عبور (حداقل ۸ کاراکتر)"
            className="px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-xs"
          />
          <select
            value={newAdm.roleId}
            onChange={(e) => setNewAdm({ ...newAdm, roleId: Number(e.target.value) })}
            className="px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-xs"
          >
            {secondaryRoles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nameFa}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="px-5 py-2 bg-[#121110] text-[#FAF8F5] rounded-lg text-xs font-medium"
        >
          ایجاد حساب مدیر
        </button>
      </form>

      {/* Admins Table */}
      <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl overflow-x-auto">
        <table className="w-full text-right text-xs">
          <thead className="bg-[#F2EFE9] border-b border-[#E5DFD5] text-[#78716C]">
            <tr>
              <th className="py-3 px-4">نام کامل</th>
              <th className="py-3 px-4">نام کاربری</th>
              <th className="py-3 px-4">موبایل</th>
              <th className="py-3 px-4">نقش</th>
              <th className="py-3 px-4">آخرین ورود</th>
              <th className="py-3 px-4">وضعیت</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5DFD5]">
            {admins.map((a) => (
              <tr key={a.id}>
                <td className="py-3 px-4 font-medium text-[#121110]">
                  {a.fullName} {a.isPrimary ? '· مدیر ارشد اصلی' : ''}
                </td>
                <td dir="ltr" className="py-3 px-4 text-right">
                  {a.username}
                </td>
                <td dir="ltr" className="py-3 px-4 text-right tabular-nums">
                  {toPersianDigits(a.mobile)}
                </td>
                <td className="py-3 px-4">
                  {a.isPrimary ? (
                    <span>مدیر ارشد</span>
                  ) : (
                    <select
                      value={a.roleId}
                      disabled={!currentAdmin.isPrimary}
                      onChange={async (e) => {
                        try {
                          await apiFetch(`/api/admin/team/admins/${a.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ roleId: Number(e.target.value) }),
                          });
                          notify('نقش مدیر تغییر کرد.', 'success');
                          await onRefresh();
                        } catch (err) {
                          notify(err instanceof ApiError ? err.message : 'خطا در تغییر نقش.', 'error');
                        }
                      }}
                      className="px-2 py-1 bg-[#FAF8F5] border border-[#E5DFD5] rounded text-xs"
                    >
                      {secondaryRoles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.nameFa}
                        </option>
                      ))}
                    </select>
                  )}
                </td>
                <td className="py-3 px-4 text-[#78716C]">{formatJalaliDate(a.lastLoginAt, true)}</td>
                <td className="py-3 px-4">
                  {a.isPrimary ? (
                    <span className="text-[#78716C]">محافظت‌شده</span>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await apiFetch(`/api/admin/team/admins/${a.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ isActive: !a.isActive }),
                          });
                          await onRefresh();
                        } catch (err) {
                          notify(err instanceof ApiError ? err.message : 'خطا.', 'error');
                        }
                      }}
                      className="underline text-[#121110]"
                    >
                      {a.isActive ? 'فعال (غیرفعال‌سازی)' : 'غیرفعال (فعال‌سازی)'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Role Permission Matrix */}
      <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#B5945B]" />
            <h3 className="text-sm font-semibold text-[#121110]">ماتریس مجوز نقش‌ها</h3>
          </div>
          {!currentAdmin.isPrimary && (
            <span className="text-xs text-[#78716C]">
              فقط مدیر ارشد اصلی مجاز به ویرایش مجوز نقش‌هاست.
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {secondaryRoles.map((role) => (
            <div key={role.id} className="p-4 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl space-y-2.5">
              <p className="text-xs font-semibold text-[#121110]">{role.nameFa}</p>
              <div className="space-y-1.5">
                {permissions.map((perm) => (
                  <label key={perm.id} className="flex items-center gap-2 text-xs text-[#1C1917]">
                    <input
                      type="checkbox"
                      disabled={!currentAdmin.isPrimary}
                      checked={role.permissionIds.includes(perm.id)}
                      onChange={() => handleTogglePerm(role, perm.id)}
                      className="accent-[#121110]"
                    />
                    <span>{perm.labelFa}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
