import { useEffect, useState } from 'react';
import { adminApi, adminFeaturesApi } from '@/lib/api';
import { ErrorMessage, LoadingSpinner } from '@/components';
import { PaidFeature, RoleDefinition } from '@/types';
import { getErrorMessage } from '@/lib/utils';

type FeatureDraft = { key: string; name: string; description: string; enabled: boolean; requiresPayment: boolean; allowedRoles: string[]; sortOrder: number };

const blankFeature: FeatureDraft = { key: '', name: '', description: '', enabled: true, requiresPayment: true, allowedRoles: ['admin', 'instructor', 'student'], sortOrder: 100 };

export function AdminPaidFeaturesManagerPage() {
  const [features, setFeatures] = useState<PaidFeature[]>([]);
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [draft, setDraft] = useState<FeatureDraft>(blankFeature);
  const [editing, setEditing] = useState<FeatureDraft | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      const [featureResponse, roleResponse] = await Promise.all([adminFeaturesApi.getAll(), adminApi.getRoles()]);
      setFeatures(featureResponse.data.features || []);
      setRoles(roleResponse.data.roles || []);
    } catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, []);

  const toggleRole = (current: string[], role: string) => current.includes(role) ? current.filter((item) => item !== role) : [...current, role];

  const addFeature = async () => {
    try {
      setSaving(true); setError(null);
      const response = await adminFeaturesApi.create(draft);
      setFeatures((current) => [...current, response.data.feature]);
      setDraft(blankFeature);
    } catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setSaving(false); }
  };

  const saveFeature = async () => {
    if (!editing || !editingId) return;
    try {
      setSaving(true); setError(null);
      const response = await adminFeaturesApi.update(editingId, editing as unknown as Record<string, unknown>);
      setFeatures((current) => current.map((feature) => feature.key === editing.key ? response.data.feature : feature));
      setEditing(null); setEditingId(null);
    } catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setSaving(false); }
  };

  const deleteFeature = async (feature: PaidFeature) => {
    if (!feature._id || !window.confirm(`Delete custom feature “${feature.name}”?`)) return;
    try { await adminFeaturesApi.remove(feature._id); setFeatures((current) => current.filter((item) => item.key !== feature.key)); }
    catch (requestError) { setError(getErrorMessage(requestError)); }
  };

  const toDraft = (feature: PaidFeature): FeatureDraft => ({ key: feature.key, name: feature.name, description: feature.description, enabled: feature.enabled, requiresPayment: feature.requiresPayment, allowedRoles: feature.allowedRoles || [], sortOrder: feature.sortOrder || 0 });

  return <div className="space-y-6">
    <header><h1 className="text-3xl font-bold text-gray-900">Paid Feature Access</h1><p className="mt-2 text-gray-600">Add features, edit access rules, and choose which roles may use each feature.</p></header>
    {error && <ErrorMessage message={error} />}
    <section className="rounded-lg bg-white p-5 shadow">
      <h2 className="text-lg font-semibold text-gray-900">Add a new feature</h2>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <input value={draft.key} onChange={(event) => setDraft({ ...draft, key: event.target.value })} placeholder="feature-key" className="rounded border px-3 py-2" />
        <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="Feature name" className="rounded border px-3 py-2" />
        <input value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} placeholder="Description" className="rounded border px-3 py-2" />
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-sm"><label><input type="checkbox" checked={draft.enabled} onChange={(event) => setDraft({ ...draft, enabled: event.target.checked })} /> <span className="ml-1">Enabled</span></label><label><input type="checkbox" checked={draft.requiresPayment} onChange={(event) => setDraft({ ...draft, requiresPayment: event.target.checked })} /> <span className="ml-1">Requires payment</span></label></div>
      <p className="mt-3 text-sm font-semibold text-gray-700">Allowed roles</p>
      <div className="mt-2 flex flex-wrap gap-4">{roles.map((role) => <label key={role.key} className="text-sm"><input type="checkbox" checked={draft.allowedRoles.includes(role.key)} onChange={() => setDraft({ ...draft, allowedRoles: toggleRole(draft.allowedRoles, role.key) })} /> <span className="ml-1">{role.name}</span></label>)}</div>
      <button type="button" onClick={() => void addFeature()} disabled={saving || !draft.key || !draft.name} className="mt-4 rounded bg-primary-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Add feature'}</button>
    </section>
    {loading ? <LoadingSpinner /> : <section className="overflow-hidden rounded-lg bg-white shadow"><table className="min-w-full text-left text-sm"><thead className="bg-gray-50 text-xs uppercase text-gray-500"><tr><th className="px-4 py-3">Feature</th><th className="px-4 py-3">Allowed roles</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr></thead><tbody className="divide-y">{features.map((feature) => <tr key={feature._id || feature.key}><td className="px-4 py-3"><p className="font-semibold text-gray-900">{feature.name}</p><p className="text-xs text-gray-500">{feature.key} · {feature.description}</p></td><td className="px-4 py-3 text-xs text-gray-600">{feature.allowedRoles?.join(', ') || 'No roles assigned'}</td><td className="px-4 py-3">{feature.enabled ? (feature.requiresPayment ? 'Paid' : 'Free') : 'Disabled'}</td><td className="px-4 py-3"><button type="button" onClick={() => { setEditing(toDraft(feature)); setEditingId(feature._id || feature.key); }} className="mr-3 text-primary-700 hover:underline">Edit</button>{feature._id && <button type="button" onClick={() => void deleteFeature(feature)} className="text-red-700 hover:underline">Delete</button>}</td></tr>)}</tbody></table></section>}
    {editing && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"><div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl"><h2 className="text-xl font-bold text-gray-900">Edit {editing.name}</h2><input value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} className="mt-4 w-full rounded border px-3 py-2" /><textarea value={editing.description} onChange={(event) => setEditing({ ...editing, description: event.target.value })} className="mt-3 w-full rounded border px-3 py-2" /><div className="mt-3 flex gap-4 text-sm"><label><input type="checkbox" checked={editing.enabled} onChange={(event) => setEditing({ ...editing, enabled: event.target.checked })} /> <span className="ml-1">Enabled</span></label><label><input type="checkbox" checked={editing.requiresPayment} onChange={(event) => setEditing({ ...editing, requiresPayment: event.target.checked })} /> <span className="ml-1">Requires payment</span></label></div><p className="mt-4 text-sm font-semibold text-gray-700">Allowed roles</p><div className="mt-2 flex flex-wrap gap-4">{roles.map((role) => <label key={role.key} className="text-sm"><input type="checkbox" checked={editing.allowedRoles.includes(role.key)} onChange={() => setEditing({ ...editing, allowedRoles: toggleRole(editing.allowedRoles, role.key) })} /> <span className="ml-1">{role.name}</span></label>)}</div><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => { setEditing(null); setEditingId(null); }} className="rounded border px-4 py-2">Cancel</button><button type="button" onClick={() => void saveFeature()} disabled={saving} className="rounded bg-primary-700 px-4 py-2 font-semibold text-white disabled:opacity-50">Save changes</button></div></div></div>}
  </div>;
}
