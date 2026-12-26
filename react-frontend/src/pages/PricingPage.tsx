import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, ShieldCheck, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ErrorMessage, LoadingSpinner } from '@/components';
import { useAuth } from '@/context/AuthContext';
import { paymentsApi } from '@/lib/api';
import { loadRazorpayCheckout } from '@/lib/razorpay';
import { formatDateTime, getErrorMessage } from '@/lib/utils';
import { AibeAccessPlan, PaymentOrderRecord, PaymentPlan } from '@/types';
import { useLocale } from '@/context/LocaleContext';

export function PricingPage() {
  const { t } = useLocale();
  const { user, refreshUser } = useAuth();
  const privileged = user?.role === 'admin' || user?.role === 'instructor';
  const [plans, setPlans] = useState<PaymentPlan[]>([]);
  const [aibePlan, setAibePlan] = useState<AibeAccessPlan | null>(null);
  const [includeAibe, setIncludeAibe] = useState<Record<string, boolean>>({});
  const [gatewayEnabled, setGatewayEnabled] = useState(true);
  const [history, setHistory] = useState<PaymentOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const plansRes = await paymentsApi.getPlans();
      setPlans(plansRes.data.plans || []);
      setAibePlan(plansRes.data.aibeAddon || null);
      setGatewayEnabled(Boolean(plansRes.data.enabled));

      if (user) {
        const historyRes = await paymentsApi.getHistory();
        setHistory(historyRes.data.orders || []);
      } else {
        setHistory([]);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSubscribe = async (plan: PaymentPlan, addAibe = false) => {
    if (!user) return;
    setError(null);
    setSuccessMessage(null);
    setBusyPlanId(`${plan.id}${addAibe ? '-aibe' : ''}`);

    try {
      const sdkLoaded = await loadRazorpayCheckout();
      if (!sdkLoaded || !window.Razorpay) {
        throw new Error('Could not load Razorpay Checkout. Please check your internet connection.');
      }

      const orderRes = await paymentsApi.createOrder({
        purpose: 'subscription',
        planId: plan.id,
        includeAibe: addAibe,
      });

      // Handle subscription stacking warning
      if (orderRes.data.warning) {
        const confirmMessage = `${orderRes.data.message}\n\nYour current subscription's remaining ${orderRes.data.activeSubscription?.remainingDays} days will be added to the new subscription.\n\nDo you want to proceed?`;
        const confirmed = window.confirm(confirmMessage);
        if (!confirmed) {
          setBusyPlanId(null);
          return;
        }
      }

      const { razorpayOrderId, amount, currency, keyId, description, prefill } = orderRes.data;

      const rzp = new window.Razorpay({
        key: keyId,
        amount,
        currency,
        name: 'LLB Knowledge Platform',
        description,
        order_id: razorpayOrderId,
        prefill,
        theme: { color: '#1d4ed8' },
        modal: {
          ondismiss: () => setBusyPlanId(null),
        },
        handler: async (paymentResponse) => {
          try {
            await paymentsApi.verifyPayment(paymentResponse);
            await refreshUser();
            await loadData();
            setSuccessMessage(`${plan.name}${addAibe ? ' + AIBE Practice Access' : ''} activated successfully!`);
          } catch (verifyErr) {
            setError(getErrorMessage(verifyErr));
          } finally {
            setBusyPlanId(null);
          }
        },
      });

      rzp.on('payment.failed', (failure) => {
        setError(failure.error?.description || 'Payment failed. Please try again.');
        setBusyPlanId(null);
      });

      rzp.open();
    } catch (err) {
      setError(getErrorMessage(err));
      setBusyPlanId(null);
    }
  };

  const handleAibeOnly = async () => {
    if (!user || !aibePlan) return;
    setError(null);
    setSuccessMessage(null);
    setBusyPlanId('aibe');
    try {
      const sdkLoaded = await loadRazorpayCheckout();
      if (!sdkLoaded || !window.Razorpay) throw new Error('Could not load Razorpay Checkout. Please check your internet connection.');
      const orderRes = await paymentsApi.createOrder({ purpose: 'aibe' });
      const { razorpayOrderId, amount, currency, keyId, description, prefill } = orderRes.data;
      const rzp = new window.Razorpay({
        key: keyId, amount, currency, name: 'LLB Knowledge Platform', description,
        order_id: razorpayOrderId, prefill, theme: { color: '#1d4ed8' },
        modal: { ondismiss: () => setBusyPlanId(null) },
        handler: async (paymentResponse) => {
          try {
            await paymentsApi.verifyPayment(paymentResponse);
            await refreshUser();
            await loadData();
            setSuccessMessage('AIBE Practice Access activated successfully!');
          } catch (verifyErr) { setError(getErrorMessage(verifyErr)); }
          finally { setBusyPlanId(null); }
        },
      });
      rzp.on('payment.failed', (failure) => { setError(failure.error?.description || 'Payment failed. Please try again.'); setBusyPlanId(null); });
      rzp.open();
    } catch (err) { setError(getErrorMessage(err)); setBusyPlanId(null); }
  };

  if (loading) return <LoadingSpinner />;

  const activeSub = user?.subscription?.status === 'active' && user.subscription.validUntil
    && new Date(user.subscription.validUntil) > new Date();

  return (
    <div className="space-y-8">
      <section className="rounded-2xl bg-gradient-to-br from-slate-950 via-primary-900 to-primary-700 p-7 text-white shadow-lg sm:p-9">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-200">
              <Sparkles className="h-4 w-4" /> Plans & Billing (INR)
            </p>
            <h1 className="mt-2 text-3xl font-bold">{t('unlockExamPrep')}</h1>
            <p className="mt-2 max-w-2xl text-sm text-primary-100">
              Pay securely in ₹ INR via UPI, Cards, or Netbanking powered by Razorpay.
            </p>
          </div>
          {user && (
            <div className="rounded-xl bg-white/10 px-4 py-3 text-sm">
              <p className="text-xs uppercase tracking-wide text-primary-200">{t('currentPlan')}</p>
              <p className="mt-1 font-semibold capitalize">
                {privileged ? `${user.role === 'admin' ? 'Administrator' : 'Instructor'} Access` : activeSub ? `${user.subscription?.plan} (Active)` : 'Free Plan'}
              </p>
              {activeSub && user.subscription?.validUntil && (
                <p className="mt-0.5 text-xs text-primary-100">
                  Valid until {new Date(user.subscription.validUntil).toLocaleDateString('en-IN')}
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {privileged && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          Your account has full access to all platform features. Subscription payment is not required for {user?.role === 'admin' ? 'administrators' : 'instructors'}.
        </div>
      )}

      {!privileged && !gatewayEnabled && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Razorpay test/live keys (`RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`) are not configured on the server yet. Add them to `backend/.env` to enable live checkout.
        </div>
      )}

      {error && <ErrorMessage message={error} />}

      {successMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <span>{successMessage}</span>
        </div>
      )}

      {!privileged && <section className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {plans.map((plan) => {
          const isPopular = plan.id === 'semester';
          const canAddAibe = Boolean(aibePlan);
          const isAddingAibe = Boolean(includeAibe[plan.id]);
          const isBusy = busyPlanId === `${plan.id}${isAddingAibe ? '-aibe' : ''}`;
          const totalPrice = plan.priceInr + (isAddingAibe ? (aibePlan?.priceInr || 400) : 0);
          return (
            <article
              key={plan.id}
              className={`flex flex-col justify-between rounded-2xl bg-white p-6 shadow-sm ring-1 ${
                isPopular ? 'ring-2 ring-primary-600' : 'ring-slate-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-slate-900">{plan.name}</h2>
                  {isPopular && (
                    <span className="rounded-full bg-primary-50 px-2.5 py-0.5 text-xs font-semibold text-primary-700">
                      Most Popular
                    </span>
                  )}
                </div>
                <p className="mt-2 text-sm text-slate-600">{plan.description}</p>
                <p className="mt-5 text-3xl font-extrabold text-slate-950">
                  ₹{plan.priceInr}
                  <span className="text-sm font-normal text-slate-500"> / {plan.durationDays} days</span>
                </p>
                <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                {canAddAibe && aibePlan && (
                  <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-950">
                    <input
                      type="checkbox"
                      checked={isAddingAibe}
                      onChange={(event) => setIncludeAibe(event.target.checked ? { [plan.id]: true } : {})}
                      className="mt-0.5 h-4 w-4 accent-primary-600"
                    />
                    <span>
                      <span className="block font-semibold">Add AIBE Practice Access (+₹{aibePlan.priceInr})</span>
                      <span className="mt-0.5 block text-xs text-blue-800">{t('oneTimeAddon')}</span>
                    </span>
                  </label>
                )}
              </div>

              <div className="mt-6">
                {user ? (
                  <button
                    type="button"
                    disabled={!gatewayEnabled || Boolean(busyPlanId)}
                    onClick={() => void handleSubscribe(plan, isAddingAibe)}
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                      isPopular
                        ? 'bg-primary-600 text-white hover:bg-primary-700 disabled:bg-primary-300'
                        : 'bg-slate-900 text-white hover:bg-slate-800 disabled:bg-slate-300'
                    }`}
                  >
                    <CreditCard className="h-4 w-4" />
                    {isBusy ? 'Opening Checkout…' : `Pay ₹${totalPrice}`}
                  </button>
                ) : (
                  <Link
                    to="/login"
                    state={{ from: '/pricing' }}
                    className="inline-flex w-full items-center justify-center rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-700"
                  >
                    Sign in to Subscribe
                  </Link>
                )}
              </div>
            </article>
          );
        })}
        {aibePlan && (
          <article className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 p-6 shadow-sm ring-2 ring-blue-200">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xl font-bold text-slate-900">{aibePlan.name}</h2>
                <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-700">{t('standalone')}</span>
              </div>
              <p className="mt-2 text-sm text-slate-600">{aibePlan.description}</p>
              <p className="mt-5 text-3xl font-extrabold text-slate-950">₹{aibePlan.priceInr}<span className="text-sm font-normal text-slate-500"> / {aibePlan.durationDays} days</span></p>
              <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                <li className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /><span>{t('aibePractice')}</span></li>
                <li className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /><span>{t('instantExplanations')}</span></li>
              </ul>
            </div>
            <div className="mt-6">
              {user ? (
                <button type="button" disabled={!gatewayEnabled || Boolean(busyPlanId)} onClick={() => void handleAibeOnly()} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:bg-blue-300">
                  <CreditCard className="h-4 w-4" />{busyPlanId === 'aibe' ? 'Opening Checkout…' : 'Buy AIBE for ₹400'}
                </button>
              ) : (
                <Link to="/login" state={{ from: '/pricing' }} className="inline-flex w-full items-center justify-center rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800">{t('signInToBuy')}</Link>
              )}
            </div>
          </article>
        )}
      </section>}

      {user && (
        <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <ShieldCheck className="h-5 w-5 text-primary-600" /> Payment History
            </h2>
          </div>
          {history.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No payments recorded yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2 pr-4">Order ID</th>
                    <th className="py-2 pr-4">Details</th>
                    <th className="py-2 pr-4">Amount</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {history.map((item) => (
                    <tr key={item._id}>
                      <td className="py-2.5 pr-4 font-mono text-xs text-slate-700">{item.razorpayOrderId}</td>
                      <td className="py-2.5 pr-4 text-slate-800">
                        {item.metadata?.description || (item.planId ? `${item.planId} plan` : item.purpose)}
                      </td>
                      <td className="py-2.5 pr-4 font-medium text-slate-900">₹{(item.amount / 100).toFixed(2)}</td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${
                            item.status === 'paid'
                              ? 'bg-emerald-50 text-emerald-700'
                              : item.status === 'failed'
                                ? 'bg-red-50 text-red-700'
                                : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-slate-500">{formatDateTime(item.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
