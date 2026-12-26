import { useEffect, useState } from 'react';
import { adminApi } from '@/lib/api';
import { ErrorMessage, LoadingSpinner } from '@/components';
import { RoleDefinition } from '@/types';
import { getErrorMessage } from '@/lib/utils';

export function AdminRolesPage() {
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState({ key: '', name: '', description: '', permissions: [] as string[] });

  const load = async () => {
    try { setLoading(true); const response = await adminApi.getRoles(); setRoles(response.data.roles || []); setPermissions(response.data.permissions || []); }
    catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const begin = (role?: RoleDefinition) => {
    setEditing(role?._id || 'new');
    setDraft(role ? { key: role.key, name: role.name, description: role.description, permissions: role.permissions } : { key: '', name: '', description: '', permissions: [] });
  };
  const save = async () => {
    try {
      const response = editing === 'new'
        ? await adminApi.createRole(draft)
        : await adminApi.updateRole(editing as string, { name: draft.name, description: draft.description, permissions: draft.permissions });
      setRoles((current) => editing === 'new' ? [...current, response.data.role] : current.map((role) => role._id === editing ? response.data.role : role));
      setEditing(null);
    } catch (requestError) { setError(getErrorMessage(requestError)); }
  };
  const remove = async (role: RoleDefinition) => {
    if (!window.confirm(`Delete role ${role.name}?`)) return;
    try { await adminApi.deleteRole(role._id); setRoles((current) => current.filter((item) => item._id !== role._id)); }
    catch (requestError) { setError(getErrorMessage(requestError)); }
  };

  return <div className="space-y-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-3xl font-bold text-gray-900">Roles & Permissions</h1><p className="mt-2 text-gray-600">Define roles and control what each role can do. Paid-feature access is assigned separately on the Paid Features page.</p></div><button type="button" onClick={() => begin()} className="rounded bg-primary-700 px-4 py-2 text-sm font-semibold text-white">Add role</button></div>{error && <ErrorMessage message={error} />}{loading ? <LoadingSpinner /> : <section className="overflow-hidden rounded-lg bg-white shadow"><table className="min-w-full text-left text-sm"><thead className="bg-gray-50 text-xs uppercase text-gray-500"><tr><th className="px-4 py-3">Role</th><th className="px-4 py-3">Permissions</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr></thead><tbody className="divide-y">{roles.map((role) => <tr key={role._id}><td className="px-4 py-3"><p className="font-semibold text-gray-900">{role.name}</p><p className="text-xs text-gray-500">{role.key}{role.system ? ' · system role' : ''}</p></td><td className="px-4 py-3 text-xs text-gray-600">{role.permissions.join(', ') || 'No permissions'}</td><td className="px-4 py-3">{role.active ? 'Active' : 'Inactive'}</td><td className="px-4 py-3"><button type="button" onClick={() => begin(role)} className="mr-3 text-primary-700 hover:underline">Edit</button>{!role.system && <button type="button" onClick={() => void remove(role)} className="text-red-700 hover:underline">Delete</button>}</td></tr>)}</tbody></table></section>}{editing && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"><div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl"><h2 className="text-xl font-bold text-gray-900">{editing === 'new' ? 'Add role' : 'Edit role'}</h2><div className="mt-4 space-y-3"><input disabled={editing !== 'new'} value={draft.key} onChange={(event) => setDraft({ ...draft, key: event.target.value })} placeholder="role-key" className="w-full rounded border px-3 py-2" /><input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="Role name" className="w-full rounded border px-3 py-2" /><textarea value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} placeholder="Description" className="w-full rounded border px-3 py-2" /> <div><p className="mb-2 text-sm font-semibold">Permissions</p>{permissions.map((permission) => <label key={permission} className="mr-4 inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.permissions.includes(permission)} onChange={(event) => setDraft({ ...draft, permissions: event.target.checked ? [...draft.permissions, permission] : draft.permissions.filter((item) => item !== permission) })} />{permission}</label>)}</div></div><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setEditing(null)} className="rounded border px-4 py-2">Cancel</button><button type="button" onClick={() => void save()} className="rounded bg-primary-700 px-4 py-2 font-semibold text-white">Save role</button></div></div></div>}</div>;
}
