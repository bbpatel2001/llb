import { useEffect, useState } from 'react';
import { adminApi, adminFeaturesApi } from '@/lib/api';
import { ErrorMessage, LoadingSpinner } from '@/components';
import { PaidFeature, RoleDefinition } from '@/types';
import { getErrorMessage } from '@/lib/utils';

export function AdminPaidFeaturesEditorPage() {
  const [features, setFeatures] = useState<PaidFeature[]>([]);
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [editing, setEditing] = useState<PaidFeature | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try { setLoading(true); const [featureResponse, roleResponse] = await Promise.all([adminFeaturesApi.getAll(), adminApi.getRoles()]); setFeatures(featureResponse.data.features || []); setRoles(roleResponse.data.roles || []); }
    catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const save = async () => {
    if (!editing) return;
    try { const response = await adminFeaturesApi.update(editing._id || editing.key, editing as unknown as Record<string, unknown>); setFeatures((current) => current.map((item) => item.key === editing.key ? response.data.feature : item)); setEditing(null); }
    catch (requestError) { setError(getErrorMessage(requestError)); }
  };
  const remove = async (feature: PaidFeature) => {
    if (!feature._id || !window.confirm(`Delete the custom feature “${feature.name}”?`)) return;
    try { await adminFeaturesApi.remove(feature._id); setFeatures((current) => current.filter((item) => item.key !== feature.key)); }
    catch (requestError) { setError(getErrorMessage(requestError)); }
  };

  return <div className="space-y-6"><div><h1 className="text-3xl font-bold text-gray-900">Paid Feature Access</h1><p className="mt-2 text-gray-600">Edit features and select exactly which roles can use them.</p></div>{error && <ErrorMessage message={error} />}{loading ? <LoadingSpinner /> : <section className="overflow-hidden rounded-lg bg-white shadow"><table className="min-w-full text-left text-sm"><thead className="bg-gray-50 text-xs uppercase text-gray-500"><tr><th className="px-4 py-3">Feature</th><th className="px-4 py-3">Allowed roles</th><th className="px-4 py-3">Payment</th><th className="px-4 py-3">Actions</th></tr></thead><tbody className="divide-y">{features.map((feature) => <tr key={feature._id || feature.key}><td className="px-4 py-3"><p className="font-semibold text-gray-900">{feature.name}</p><p className="text-xs text-gray-500">{feature.key}</p></td><td className="px-4 py-3 text-xs text-gray-600">{feature.allowedRoles?.join(', ') || 'None'}</td><td className="px-4 py-3">{feature.requiresPayment ? 'Paid' : 'Free'}</td><td className="px-4 py-3"><button type="button" onClick={() => setEditing({ ...feature, allowedRoles: feature.allowedRoles || [] })} className="mr-3 text-primary-700 hover:underline">Edit</button>{feature._id && <button type="button" onClick={() => void remove(feature)} className="text-red-700 hover:underline">Delete</button>}</td></tr>)}</tbody></table></section>}{editing && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"><div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl"><h2 className="text-xl font-bold text-gray-900">Edit {editing.name}</h2><input value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} className="mt-4 w-full rounded border px-3 py-2" /><textarea value={editing.description} onChange={(event) => setEditing({ ...editing, description: event.target.value })} className="mt-3 w-full rounded border px-3 py-2" /><label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={editing.enabled} onChange={(event) => setEditing({ ...editing, enabled: event.target.checked })} /> Enabled</label><label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={editing.requiresPayment} onChange={(event) => setEditing({ ...editing, requiresPayment: event.target.checked })} /> Requires payment</label><div className="mt-4"><p className="mb-2 text-sm font-semibold">Roles allowed to use this feature</p>{roles.map((role) => <label key={role.key} className="mr-4 inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={(editing.allowedRoles || []).includes(role.key)} onChange={(event) => setEditing({ ...editing, allowedRoles: event.target.checked ? [...(editing.allowedRoles || []), role.key] : (editing.allowedRoles || []).filter((item) => item !== role.key) })} />{role.name}</label>)}</div><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setEditing(null)} className="rounded border px-4 py-2">Cancel</button><button type="button" onClick={() => void save()} className="rounded bg-primary-700 px-4 py-2 font-semibold text-white">Save changes</button></div></div></div>}</div>;
}
