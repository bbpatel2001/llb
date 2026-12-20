import { useEffect, useMemo, useState } from 'react';
import { featuresApi } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

interface WatermarkSettings { enabled: boolean; template: string; opacity: number; angle: number; color: string; }
const fallback: WatermarkSettings = { enabled: true, template: 'LLB KNOWLEDGE PLATFORM · Xeevi Computer System · info@xeevi.com · {email} · DO NOT REDISTRIBUTE · {date}', opacity: 0.12, angle: -35, color: '#0f172a' };

export function ContentWatermark() {
  const { user } = useAuth();
  const [settings, setSettings] = useState<WatermarkSettings>(fallback);
  useEffect(() => { featuresApi.getWatermark().then((response) => setSettings({ ...fallback, ...response.data.watermark })).catch(() => undefined); }, []);
  const text = useMemo(() => {
    const values: Record<string, string> = { name: user?.name || 'Registered User', email: user?.email || '', userId: user?.id || '', date: new Date().toLocaleDateString('en-GB') };
    return settings.template.replace(/\{(name|email|userId|date)\}/g, (_match, key: string) => values[key] || '');
  }, [settings.template, user?.email, user?.id, user?.name]);
  if (!settings.enabled) return null;
  return <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden" style={{ opacity: settings.opacity }}><div className="absolute left-1/2 top-1/2 whitespace-nowrap text-sm font-bold tracking-wider" style={{ color: settings.color, transform: `translate(-50%, -50%) rotate(${settings.angle}deg)` }}>{text}</div></div>;
}
