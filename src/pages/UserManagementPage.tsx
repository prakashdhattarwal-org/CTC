import React, { useCallback, useEffect, useState } from 'react';
import {
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  Shield,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import { useAuth } from '@/src/context/AuthContext';
import {
  createUserAccountByAdmin,
  fetchAllUsers,
  triggerPasswordReset,
  updateUserAccountByAdmin,
} from '@/src/services/userService';
import type { AccountStatus, UserProfile, UserRole, WeightUnit } from '@/src/types';
import { formatTimestampKolkata } from '@/src/utils/formatters';

export const UserManagementPage: React.FC = () => {
  const { profile } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Create user modal/form
  const [showCreate, setShowCreate] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [tempPassword, setTempPassword] = useState('');
  const [role, setRole] = useState<UserRole>('operator');
  const [canEditEntries, setCanEditEntries] = useState(false);
  const [defaultWeightUnit, setDefaultWeightUnit] = useState<WeightUnit>('Ton');
  const [creating, setCreating] = useState(false);

  // Edit user modal
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('operator');
  const [editStatus, setEditStatus] = useState<AccountStatus>('active');
  const [editCanEdit, setEditCanEdit] = useState(false);
  const [editUnit, setEditUnit] = useState<WeightUnit>('Ton');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchAllUsers();
      list.sort((a, b) => a.fullName.localeCompare(b.fullName));
      setUsers(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setError('');
    setSuccessMsg('');
    setCreating(true);
    try {
      await createUserAccountByAdmin(
        {
          fullName,
          email,
          temporaryPassword: tempPassword,
          role,
          canEditEntries,
          defaultWeightUnit,
        },
        { uid: profile.uid, name: profile.fullName }
      );
      setSuccessMsg(
        `User ${fullName.trim()} (${email.trim()}) created. A verification email has been sent.`
      );
      setFullName('');
      setEmail('');
      setTempPassword('');
      setRole('operator');
      setCanEditEntries(false);
      setShowCreate(false);
      await loadUsers();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/email-already-in-use') {
        setError('This email address is already registered in Firebase Authentication.');
      } else if (code === 'auth/operation-not-allowed') {
        setError(
          'Email/Password sign-in provider must be enabled in Firebase Console → Authentication → Sign-in method before creating password accounts.'
        );
      } else {
        setError(err instanceof Error ? err.message : 'Unable to create user.');
      }
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (u: UserProfile) => {
    setEditingUser(u);
    setEditName(u.fullName);
    setEditRole(u.role);
    setEditStatus(u.status);
    setEditCanEdit(u.canEditEntries);
    setEditUnit(u.defaultWeightUnit);
    setError('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !editingUser) return;
    setSavingEdit(true);
    setError('');
    setSuccessMsg('');
    try {
      await updateUserAccountByAdmin(
        editingUser,
        {
          fullName: editName,
          role: editRole,
          status: editStatus,
          canEditEntries: editCanEdit,
          defaultWeightUnit: editUnit,
        },
        { uid: profile.uid, name: profile.fullName }
      );
      setSuccessMsg(`Updated account for ${editingUser.email}.`);
      setEditingUser(null);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update user.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleQuickToggleStatus = async (u: UserProfile) => {
    if (!profile || u.uid === profile.uid) return;
    setError('');
    setSuccessMsg('');
    try {
      await updateUserAccountByAdmin(
        u,
        {
          fullName: u.fullName,
          role: u.role,
          status: u.status === 'active' ? 'inactive' : 'active',
          canEditEntries: u.canEditEntries,
          defaultWeightUnit: u.defaultWeightUnit,
        },
        { uid: profile.uid, name: profile.fullName }
      );
      setSuccessMsg(
        `User ${u.fullName} ${u.status === 'active' ? 'deactivated' : 'activated'}.`
      );
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update user status.');
    }
  };

  const handleResetPassword = async (emailAddr: string) => {
    setError('');
    setSuccessMsg('');
    try {
      await triggerPasswordReset(emailAddr);
      setSuccessMsg(`Password reset email sent to ${emailAddr}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset email.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white border border-slate-200 rounded-xl p-5">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Users & Role Access Control
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Create individual operator/admin accounts, manage edit privileges, and audit logins.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadUsers()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowCreate((s) => !s)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs sm:text-sm font-medium rounded-lg whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            Create User
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 text-xs sm:text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 text-xs sm:text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl">
          {successMsg}
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreateUser}
          className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Provision New User Account
            </h3>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Full Name <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Rajesh Kumar"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Email Address <span className="text-red-600">*</span>
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operator@company.com"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Initial Password <span className="text-red-600">*</span>
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={tempPassword}
                onChange={(e) => setTempPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="operator">Operator</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Default Weight Unit
              </label>
              <select
                value={defaultWeightUnit}
                onChange={(e) => setDefaultWeightUnit(e.target.value as WeightUnit)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Ton">Ton</option>
                <option value="KG">KG</option>
              </select>
            </div>

            {role === 'operator' && (
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={canEditEntries}
                    onChange={(e) => setCanEditEntries(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Authorize operator to edit vehicle entries
                </label>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              {creating ? 'Creating Account...' : 'Create Account'}
            </button>
          </div>
        </form>
      )}

      {/* Users Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading users...</div>
        ) : users.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No users registered yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Full Name</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Email</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">User ID</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Role</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Status</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Edit Access</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Last Login</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Created By</th>
                  <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isSelf = u.uid === profile?.uid;
                  return (
                    <tr key={u.uid} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                        {u.fullName} {isSelf && <span className="text-slate-400">(You)</span>}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{u.email}</td>
                      <td className="px-4 py-3 font-mono-tabular text-slate-500 whitespace-nowrap">
                        {u.uid.slice(0, 10)}...
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            u.role === 'admin' ? 'text-blue-900' : 'text-slate-700'
                          }`}
                        >
                          {u.role === 'admin' && <Shield className="w-3 h-3" />}
                          {u.role === 'admin' ? 'Admin' : 'Operator'}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            u.status === 'active' ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {u.status === 'active' ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {u.role === 'admin' || u.canEditEntries ? 'Authorized' : 'View & Add'}
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-slate-600 whitespace-nowrap">
                        {formatTimestampKolkata(u.lastLoginAt)}
                      </td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                        {u.createdByName}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            title="Edit User"
                            className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleResetPassword(u.email)}
                            title="Send Password Reset Email"
                            className="p-1.5 text-slate-500 hover:text-blue-900 rounded hover:bg-blue-50"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => void handleQuickToggleStatus(u)}
                              title={u.status === 'active' ? 'Deactivate User' : 'Activate User'}
                              className={`p-1.5 rounded ${
                                u.status === 'active'
                                  ? 'text-slate-500 hover:text-red-700 hover:bg-red-50'
                                  : 'text-emerald-700 hover:bg-emerald-50'
                              }`}
                            >
                              {u.status === 'active' ? (
                                <UserX className="w-3.5 h-3.5" />
                              ) : (
                                <UserCheck className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit User Modal */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveEdit}
            className="max-w-md w-full bg-white border border-slate-200 rounded-xl shadow-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Edit User Account</h3>
                <p className="text-xs text-slate-500">{editingUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
                  <select
                    value={editRole}
                    disabled={editingUser.uid === profile?.uid}
                    onChange={(e) => setEditRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                  >
                    <option value="operator">Operator</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={editStatus}
                    disabled={editingUser.uid === profile?.uid}
                    onChange={(e) => setEditStatus(e.target.value as AccountStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Default Weight Unit
                </label>
                <select
                  value={editUnit}
                  onChange={(e) => setEditUnit(e.target.value as WeightUnit)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Ton">Ton</option>
                  <option value="KG">KG</option>
                </select>
              </div>

              {editRole === 'operator' && (
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editCanEdit}
                    onChange={(e) => setEditCanEdit(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Authorize operator to edit vehicle entries
                </label>
              )}
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg disabled:opacity-50"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
