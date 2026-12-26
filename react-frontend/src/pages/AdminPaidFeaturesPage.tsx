import { useEffect, useState } from 'react';
import { adminFeaturesApi } from '@/lib/api';
import { ErrorMessage, LoadingSpinner } from '@/components';
import { PaidFeature } from '@/types';
import { getErrorMessage } from '@/lib/utils';

export function AdminPaidFeaturesPage() {
  const [features, setFeatures] = useState<PaidFeature[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newFeature, setNewFeature] = useState({ key: '', name: '', description: '' });

  const load = async () => {
    try { setLoading(true); setError(null); const response = await adminFeaturesApi.getAll(); setFeatures(response.data.features || []); }
    catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const update = async (feature: PaidFeature, payload: Record<string, unknown>) => {
    try { const response = await adminFeaturesApi.update(feature._id || feature.key, payload); setFeatures((current) => current.map((item) => item.key === feature.key ? response.data.feature : item)); }
    catch (requestError) { setError(getErrorMessage(requestError)); }
  };
  const remove = async (feature: PaidFeature) => {
    if (!feature._id || !window.confirm(`Delete the custom feature “${feature.name}”?`)) return;
    try { await adminFeaturesApi.remove(feature._id); setFeatures((current) => current.filter((item) => item._id !== feature._id)); }
    catch (requestError) { setError(getErrorMessage(requestError)); }
  };
  const create = async () => {
    try { const response = await adminFeaturesApi.create({ ...newFeature, enabled: true, requiresPayment: true, sortOrder: 100 }); setFeatures((current) => [...current, response.data.feature]); setNewFeature({ key: '', name: '', description: '' }); }
    catch (requestError) { setError(getErrorMessage(requestError)); }
  };

  return <div className="space-y-6"><div><h1 className="text-3xl font-bold text-gray-900">Paid Feature Access</h1><p className="mt-2 text-gray-600">Control which study features require an active subscription. Admins and instructors always retain access.</p></div>{error && <ErrorMessage message={error} />}{loading ? <LoadingSpinner /> : <><section className="rounded-lg bg-white p-5 shadow"><h2 className="font-semibold text-gray-900">Add custom feature</h2><div className="mt-3 grid gap-3 md:grid-cols-3"><input value={newFeature.key} onChange={(event) => setNewFeature({ ...newFeature, key: event.target.value })} placeholder="feature-key" className="rounded border px-3 py-2" /><input value={newFeature.name} onChange={(event) => setNewFeature({ ...newFeature, name: event.target.value })} placeholder="Feature name" className="rounded border px-3 py-2" /><input value={newFeature.description} onChange={(event) => setNewFeature({ ...newFeature, description: event.target.value })} placeholder="Description" className="rounded border px-3 py-2" /></div><button type="button" onClick={() => void create()} disabled={!newFeature.key || !newFeature.name} className="mt-3 rounded bg-primary-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Add feature</button></section><section className="overflow-hidden rounded-lg bg-white shadow"><table className="min-w-full text-left text-sm"><thead className="bg-gray-50 text-xs uppercase text-gray-500"><tr><th className="px-4 py-3">Feature</th><th className="px-4 py-3">Enabled</th><th className="px-4 py-3">Requires payment</th><th className="px-4 py-3">Actions</th></tr></thead><tbody className="divide-y">{features.map((feature) => <tr key={feature._id || feature.key}><td className="px-4 py-3"><p className="font-semibold text-gray-900">{feature.name}</p><p className="text-xs text-gray-500">{feature.key} · {feature.description}</p></td><td className="px-4 py-3"><input type="checkbox" checked={feature.enabled} onChange={(event) => void update(feature, { enabled: event.target.checked })} /></td><td className="px-4 py-3"><input type="checkbox" checked={feature.requiresPayment} onChange={(event) => void update(feature, { requiresPayment: event.target.checked })} /></td><td className="px-4 py-3">{feature._id ? <button type="button" onClick={() => void remove(feature)} className="text-red-700 hover:underline">Delete override</button> : <span className="text-xs text-gray-500">Default rule (edit to create override)</span>}</td></tr>)}</tbody></table></section></>}</div>;
}
