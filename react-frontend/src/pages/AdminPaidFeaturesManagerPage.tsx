import { useEffect, useState } from 'react';
import { adminApi, adminFeaturesApi } from '@/lib/api';
import { ErrorMessage, LoadingSpinner } from '@/components';
import { PaidFeature, RoleDefinition } from '@/types';
import { getErrorMessage } from '@/lib/utils';

type AccessMode = 'denied' | 'free' | 'paid' | 'preview';
type FeatureDraft = { key: string; name: string; description: string; enabled: boolean; accessRules: Record<string, AccessMode>; sortOrder: number };
const blankFeature: FeatureDraft = { key: '', name: '', description: '', enabled: true, accessRules: {}, sortOrder: 100 };
const modeLabel: Record<AccessMode, string> = { denied: 'Denied', free: 'Free', paid: 'Paid', preview: 'Preview' };

function rulesToMap(feature: PaidFeature): Record<string, AccessMode> { return Object.fromEntries((feature.accessRules || []).map((rule) => [rule.role, rule.access])); }
function mapToRules(accessRules: Record<string, AccessMode>) { return Object.entries(accessRules).map(([role, access]) => ({ role, access })); }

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
    try { setLoading(true); const [featureResponse, roleResponse] = await Promise.all([adminFeaturesApi.getAll(), adminApi.getRoles()]); setFeatures(featureResponse.data.features || []); setRoles(roleResponse.data.roles || []); }
    catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const save = async (value: FeatureDraft, id?: string) => {
    try {
      setSaving(true); setError(null);
      const response = id ? await adminFeaturesApi.update(id, { ...value, accessRules: mapToRules(value.accessRules) }) : await adminFeaturesApi.create({ ...value, accessRules: mapToRules(value.accessRules) });
      if (id) setFeatures((current) => current.map((feature) => feature.key === value.key ? response.data.feature : feature));
      else setFeatures((current) => [...current, response.data.feature]);
      setEditing(null); setEditingId(null); setDraft(blankFeature);
    } catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setSaving(false); }
  };
  const remove = async (feature: PaidFeature) => { if (!feature._id || !window.confirm(`Delete feature “${feature.name}”?`)) return; try { await adminFeaturesApi.remove(feature._id); setFeatures((current) => current.filter((item) => item.key !== feature.key)); } catch (requestError) { setError(getErrorMessage(requestError)); } };
  const updateMode = (value: FeatureDraft, role: string, access: AccessMode): FeatureDraft => ({ ...value, accessRules: { ...value.accessRules, [role]: access } });

  const editor = (value: FeatureDraft, id?: string) => <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"><div className="w-full max-w-2xl rounded-xl bg-white p-6 shadow-xl"><h2 className="text-xl font-bold text-gray-900">{id ? `Edit ${value.name}` : 'Add feature'}</h2><input disabled={Boolean(id)} value={value.key} onChange={(event) => id ? undefined : setDraft({ ...value, key: event.target.value })} placeholder="feature-key" className="mt-4 w-full rounded border px-3 py-2" /><input value={value.name} onChange={(event) => id ? setEditing({ ...value, name: event.target.value }) : setDraft({ ...value, name: event.target.value })} placeholder="Feature name" className="mt-3 w-full rounded border px-3 py-2" /><textarea value={value.description} onChange={(event) => id ? setEditing({ ...value, description: event.target.value }) : setDraft({ ...value, description: event.target.value })} placeholder="Description" className="mt-3 w-full rounded border px-3 py-2" /><label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" checked={value.enabled} onChange={(event) => id ? setEditing({ ...value, enabled: event.target.checked }) : setDraft({ ...value, enabled: event.target.checked })} /> Enabled</label><p className="mt-4 text-sm font-semibold text-gray-700">Access by role</p><div className="mt-2 grid gap-3 sm:grid-cols-2">{roles.map((role) => <label key={role.key} className="text-sm">{role.name}<select value={value.accessRules[role.key] || 'denied'} onChange={(event) => { const next = updateMode(value, role.key, event.target.value as AccessMode); id ? setEditing(next) : setDraft(next); }} className="mt-1 w-full rounded border px-2 py-2">{(['denied', 'free', 'paid', 'preview'] as AccessMode[]).map((mode) => <option key={mode} value={mode}>{modeLabel[mode]}</option>)}</select></label>)}</div><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => id ? (setEditing(null), setEditingId(null)) : setDraft(blankFeature)} className="rounded border px-4 py-2">Cancel</button><button type="button" onClick={() => void save(value, id)} disabled={saving || !value.key || !value.name} className="rounded bg-primary-700 px-4 py-2 font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : id ? 'Save changes' : 'Add feature'}</button></div></div></div>;

  return <div className="space-y-6"><header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-3xl font-bold text-gray-900">Feature Access Policies</h1><p className="mt-2 text-gray-600">Configure access separately for every role. Policies are stored in the database.</p></div><button type="button" onClick={() => setDraft({ ...blankFeature })} className="rounded bg-primary-700 px-4 py-2 text-sm font-semibold text-white">Add feature</button></header>{error && <ErrorMessage message={error} />}{loading ? <LoadingSpinner /> : <section className="overflow-hidden rounded-lg bg-white shadow"><table className="min-w-full text-left text-sm"><thead className="bg-gray-50 text-xs uppercase text-gray-500"><tr><th className="px-4 py-3">Feature</th><th className="px-4 py-3">Role access</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr></thead><tbody className="divide-y">{features.map((feature) => <tr key={feature._id || feature.key}><td className="px-4 py-3"><p className="font-semibold text-gray-900">{feature.name}</p><p className="text-xs text-gray-500">{feature.key} · {feature.description}</p></td><td className="px-4 py-3 text-xs text-gray-600">{(feature.accessRules || []).map((rule) => `${rule.role}: ${modeLabel[rule.access]}`).join(', ') || 'No access rules'}</td><td className="px-4 py-3">{feature.enabled ? 'Enabled' : 'Disabled'}</td><td className="px-4 py-3"><button type="button" onClick={() => { setEditing({ key: feature.key, name: feature.name, description: feature.description, enabled: feature.enabled, accessRules: rulesToMap(feature), sortOrder: feature.sortOrder || 0 }); setEditingId(feature._id || feature.key); }} className="mr-3 text-primary-700 hover:underline">Edit</button>{feature._id && <button type="button" onClick={() => void remove(feature)} className="text-red-700 hover:underline">Delete</button>}</td></tr>)}</tbody></table></section>}{editing && editor(editing, editingId || undefined)}{draft.key && !editing && editor(draft)}</div>;
}
