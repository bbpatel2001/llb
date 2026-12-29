import { useEffect, useState } from 'react';
import { Lock, Pencil, Plus, ShieldCheck, Trash2, Eye, CheckCircle2, XCircle, Info } from 'lucide-react';
import { adminApi, adminFeaturesApi } from '@/lib/api';
import { ErrorMessage, LoadingSpinner } from '@/components';
import { PaidFeature, RoleDefinition } from '@/types';
import { getErrorMessage } from '@/lib/utils';

type AccessMode = 'denied' | 'free' | 'paid' | 'preview';

type RoleRuleDraft = {
  access: AccessMode;
  previewLimit?: number;
};

type FeatureDraft = {
  key: string;
  name: string;
  description: string;
  enabled: boolean;
  accessRules: Record<string, RoleRuleDraft>;
  sortOrder: number;
};

const BLANK_FEATURE: FeatureDraft = {
  key: '',
  name: '',
  description: '',
  enabled: true,
  accessRules: {},
  sortOrder: 100,
};

const MODE_META: Record<AccessMode, { label: string; hint: string; badge: string }> = {
  free: {
    label: 'Free',
    hint: 'Full unrestricted access',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  preview: {
    label: 'Preview',
    hint: 'Limited items, then prompt to subscribe',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  paid: {
    label: 'Paid',
    hint: 'Requires active subscription',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  denied: {
    label: 'Denied',
    hint: 'Blocked for this role',
    badge: 'bg-red-50 text-red-700 border-red-200',
  },
};

function rulesToMap(feature: PaidFeature): Record<string, RoleRuleDraft> {
  return Object.fromEntries(
    (feature.accessRules || []).map((rule) => [
      rule.role,
      {
        access: rule.access,
        previewLimit: rule.access === 'preview' ? rule.previewLimit ?? 1 : undefined,
      },
    ]),
  );
}

function mapToRules(accessRules: Record<string, RoleRuleDraft>) {
  return Object.entries(accessRules).map(([role, rule]) => {
    if (rule.access === 'preview') {
      const limit = Math.max(1, Math.min(100, Math.floor(Number(rule.previewLimit) || 1)));
      return { role, access: rule.access, previewLimit: limit };
    }
    return { role, access: rule.access };
  });
}

function defaultRulesForRoles(roles: RoleDefinition[]): Record<string, RoleRuleDraft> {
  const map: Record<string, RoleRuleDraft> = {};
  roles.forEach((role) => {
    if (role.key === 'admin' || role.key === 'instructor') {
      map[role.key] = { access: 'free' };
    } else if (role.key === 'student') {
      map[role.key] = { access: 'preview', previewLimit: 1 };
    } else {
      map[role.key] = { access: 'denied' };
    }
  });
  return map;
}

export function AdminPaidFeaturesManagerPage() {
  const [features, setFeatures] = useState<PaidFeature[]>([]);
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [draft, setDraft] = useState<FeatureDraft | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      const [featureResponse, roleResponse] = await Promise.all([
        adminFeaturesApi.getAll(),
        adminApi.getRoles(),
      ]);
      setFeatures(featureResponse.data.features || []);
      setRoles(roleResponse.data.roles || []);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const openCreateModal = () => {
    setError(null);
    setEditingId(null);
    setDraft({
      ...BLANK_FEATURE,
      accessRules: defaultRulesForRoles(roles),
    });
  };

  const openEditModal = (feature: PaidFeature) => {
    setError(null);
    setEditingId(feature._id || feature.key);
    setDraft({
      key: feature.key,
      name: feature.name,
      description: feature.description,
      enabled: feature.enabled,
      accessRules: rulesToMap(feature),
      sortOrder: feature.sortOrder || 0,
    });
  };

  const closeModal = () => {
    setDraft(null);
    setEditingId(null);
  };

  const save = async () => {
    if (!draft) return;
    try {
      setSaving(true);
      setError(null);
      const payload = {
        ...draft,
        accessRules: mapToRules(draft.accessRules),
      };
      const response = editingId
        ? await adminFeaturesApi.update(editingId, payload)
        : await adminFeaturesApi.create(payload);
      if (editingId) {
        setFeatures((current) =>
          current.map((feature) => (feature.key === draft.key ? response.data.feature : feature)),
        );
      } else {
        setFeatures((current) => [...current, response.data.feature]);
      }
      closeModal();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (feature: PaidFeature) => {
    if (!feature._id || !window.confirm(`Delete feature "${feature.name}"?`)) return;
    try {
      await adminFeaturesApi.remove(feature._id);
      setFeatures((current) => current.filter((item) => item.key !== feature.key));
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  };

  const updateRoleAccess = (roleKey: string, access: AccessMode) => {
    if (!draft) return;
    const prev = draft.accessRules[roleKey];
    setDraft({
      ...draft,
      accessRules: {
        ...draft.accessRules,
        [roleKey]: {
          access,
          previewLimit: access === 'preview' ? prev?.previewLimit ?? 1 : undefined,
        },
      },
    });
  };

  const updatePreviewLimit = (roleKey: string, limit: number) => {
    if (!draft) return;
    const prev = draft.accessRules[roleKey] || { access: 'preview' as AccessMode };
    setDraft({
      ...draft,
      accessRules: {
        ...draft.accessRules,
        [roleKey]: {
          ...prev,
          previewLimit: Math.max(1, Math.min(100, Math.floor(limit) || 1)),
        },
      },
    });
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Feature Access Policies</h1>
          <p className="mt-1 text-sm text-gray-600">
            Configure access mode and preview limits separately for every role. Policies are stored in the database.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-lg bg-primary-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-800"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add feature
        </button>
      </header>

      <section className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-slate-900">Admin &amp; Instructor</p>
            <p className="text-xs text-slate-600">Always have full, unrestricted access to every feature.</p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Eye className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-slate-900">Free Student (Preview)</p>
            <p className="text-xs text-slate-600">
              Sees limited items (e.g., 1 answer, 2 AIBE questions, latest 2 papers) and a subscribe prompt.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-slate-900">Paid Student</p>
            <p className="text-xs text-slate-600">Unlocks everything within their current semester.</p>
          </div>
        </div>
      </section>

      {error && <ErrorMessage message={error} />}

      {loading ? (
        <LoadingSpinner />
      ) : (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Feature</th>
                  <th className="px-5 py-3">Role access</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {features.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-10 text-center text-sm text-slate-500">
                      No feature policies configured yet. Click &ldquo;Add feature&rdquo; to create one.
                    </td>
                  </tr>
                ) : (
                  features.map((feature) => (
                    <tr key={feature._id || feature.key} className="hover:bg-slate-50/60">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">{feature.name}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700">
                            {feature.key}
                          </code>
                          {feature.description ? ` · ${feature.description}` : ''}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-1.5">
                          {(feature.accessRules || []).length === 0 ? (
                            <span className="text-xs text-slate-400">No rules</span>
                          ) : (
                            feature.accessRules.map((rule) => {
                              const meta = MODE_META[rule.access] || MODE_META.denied;
                              return (
                                <span
                                  key={rule.role}
                                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.badge}`}
                                >
                                  <span className="capitalize">{rule.role}:</span>
                                  <span>
                                    {meta.label}
                                    {rule.access === 'preview' && rule.previewLimit
                                      ? ` (${rule.previewLimit})`
                                      : ''}
                                  </span>
                                </span>
                              );
                            })
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        {feature.enabled ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Enabled
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Disabled
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(feature)}
                          className="mr-3 inline-flex items-center gap-1 text-xs font-semibold text-primary-700 hover:underline"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </button>
                        {feature._id && (
                          <button
                            type="button"
                            onClick={() => void remove(feature)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {draft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {editingId ? `Edit ${draft.name}` : 'Add feature policy'}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Use <strong>Preview</strong> mode to allow limited items (e.g. 1 answer, 2 papers, 2 AIBE questions) for free users.
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close"
              >
                <XCircle className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium text-slate-700">
                  Feature key
                  <input
                    disabled={Boolean(editingId)}
                    value={draft.key}
                    onChange={(event) => setDraft({ ...draft, key: event.target.value })}
                    placeholder="e.g. question-papers"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Feature name
                  <input
                    value={draft.name}
                    onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                    placeholder="e.g. Question papers"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
              </div>

              <label className="block text-sm font-medium text-slate-700">
                Description
                <textarea
                  rows={2}
                  value={draft.description}
                  onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                  placeholder="Short description of what this feature controls."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>

              <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={draft.enabled}
                  onChange={(event) => setDraft({ ...draft, enabled: event.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-primary-700"
                />
                Enabled
              </label>

              <div>
                <p className="text-sm font-semibold text-slate-800">Access by role</p>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  {roles.map((role) => {
                    const rule = draft.accessRules[role.key] || { access: 'denied' as AccessMode };
                    const isPrivileged = role.key === 'admin' || role.key === 'instructor';
                    return (
                      <div
                        key={role.key}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-slate-900">{role.name}</span>
                          <span className="text-[11px] uppercase tracking-wide text-slate-400">
                            {role.key}
                          </span>
                        </div>
                        {isPrivileged ? (
                          <p className="mt-2 inline-flex items-center gap-1 text-xs text-emerald-700">
                            <Info className="h-3.5 w-3.5" aria-hidden="true" />
                            Unrestricted access (system role)
                          </p>
                        ) : (
                          <>
                            <select
                              value={rule.access}
                              onChange={(event) =>
                                updateRoleAccess(role.key, event.target.value as AccessMode)
                              }
                              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                            >
                              {(['free', 'preview', 'paid', 'denied'] as AccessMode[]).map((mode) => (
                                <option key={mode} value={mode}>
                                  {MODE_META[mode].label} — {MODE_META[mode].hint}
                                </option>
                              ))}
                            </select>
                            {rule.access === 'preview' && (
                              <label className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-700">
                                <span>Preview limit (items)</span>
                                <input
                                  type="number"
                                  min={1}
                                  max={100}
                                  value={rule.previewLimit ?? 1}
                                  onChange={(event) =>
                                    updatePreviewLimit(role.key, Number(event.target.value))
                                  }
                                  className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-right text-sm font-semibold"
                                />
                              </label>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void save()}
                disabled={saving || !draft.key.trim() || !draft.name.trim()}
                className="rounded-lg bg-primary-700 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-800 disabled:opacity-50"
              >
                {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add feature'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
