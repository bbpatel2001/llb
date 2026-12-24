import { Pause, Play, Square, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { featuresApi } from '@/lib/api';

type SpeechLanguage = 'en' | 'gu' | 'mr' | 'hi' | 'ta' | 'te' | 'or' | 'kn';

const voiceLanguages: Record<SpeechLanguage, string> = {
  en: 'en-IN', gu: 'gu-IN', mr: 'mr-IN', hi: 'hi-IN', ta: 'ta-IN', te: 'te-IN', or: 'or-IN', kn: 'kn-IN',
};

const MAX_CHUNK_LENGTH = 220;
let featureCheck: Promise<{ enabled: boolean; requiresPayment: boolean; allowedRoles?: string[]; enforcementEnabled: boolean }> | null = null;

function canUseTextToSpeech(role: string | undefined, activeSubscription: boolean | undefined, feature: { enabled: boolean; requiresPayment: boolean; allowedRoles?: string[] } | undefined, privileged: boolean | undefined, enforcementEnabled: boolean | undefined) {
  if (privileged) return true;
  if (!feature?.enabled) return false;
  if (!enforcementEnabled) return true;
  if (!feature.allowedRoles?.includes(role || '')) return false;
  if (!feature.requiresPayment) return true;
  return Boolean(activeSubscription);
}

function splitText(text: string): string[] {
  const sentences = text.replace(/\s+/g, ' ').trim().split(/(?<=[.!?।॥])\s+/);
  const chunks: string[] = [];
  let current = '';
  sentences.forEach((sentence) => {
    if (!sentence) return;
    if ((current + ' ' + sentence).trim().length <= MAX_CHUNK_LENGTH) current = `${current} ${sentence}`.trim();
    else { if (current) chunks.push(current); current = sentence; }
  });
  if (current) chunks.push(current);
  return chunks.length ? chunks : [text.trim()];
}

interface TextToSpeechButtonProps { text: string; language?: string; }

export function TextToSpeechButton({ text, language = 'en' }: TextToSpeechButtonProps) {
  const { user } = useAuth();
  const [visible, setVisible] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(0.92);
  const chunksRef = useRef<string[]>([]);
  const chunkIndexRef = useRef(0);
  const speechRunRef = useRef(0);
  const speedRef = useRef(0.92);

  useEffect(() => {
    let mounted = true;
    if (!user || typeof window === 'undefined' || !('speechSynthesis' in window)) return () => { mounted = false; };
    if (!featureCheck) {
      featureCheck = featuresApi.getAll().then((response) => {
        const data = response.data as { features?: Array<{ key: string; enabled: boolean; requiresPayment: boolean; allowedRoles?: string[] }>; enforcementEnabled?: boolean };
        const feature = data.features?.find((item) => item.key === 'text-to-speech');
        return { enabled: Boolean(feature?.enabled), requiresPayment: Boolean(feature?.requiresPayment), allowedRoles: feature?.allowedRoles, enforcementEnabled: Boolean(data.enforcementEnabled) };
      }).catch(() => ({ enabled: false, requiresPayment: true, allowedRoles: [], enforcementEnabled: true }));
    }
    void featureCheck.then((feature) => {
      const privileged = user.role === 'admin' || user.role === 'instructor';
      const activeSubscription = user.subscription?.status === 'active'
        && Boolean(user.subscription.validUntil)
        && new Date(user.subscription.validUntil as string) > new Date();
      if (mounted) setVisible(canUseTextToSpeech(user.role, activeSubscription, feature, privileged, feature.enforcementEnabled));
    });
    return () => { mounted = false; };
  }, [user]);

  useEffect(() => () => { window.speechSynthesis?.cancel(); }, []);

  if (!visible) return null;

  const stop = () => {
    window.speechSynthesis.cancel();
    chunksRef.current = [];
    chunkIndexRef.current = 0;
    setSpeaking(false);
    setPaused(false);
  };

  const queueSpeech = () => {
    const run = ++speechRunRef.current;
    chunksRef.current.forEach((chunk, index) => {
      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.lang = voiceLanguages[language as SpeechLanguage] || 'en-IN';
      utterance.rate = speedRef.current;
      utterance.onend = () => {
        if (run !== speechRunRef.current) return;
        chunkIndexRef.current = index + 1;
        if (index === chunksRef.current.length - 1) stop();
      };
      utterance.onerror = () => { if (run === speechRunRef.current) stop(); };
      // Queue every chunk up front so the browser does not pause while the
      // next utterance is created after a sentence or line ending.
      window.speechSynthesis.speak(utterance);
    });
  };

  const play = () => {
    if (paused) { window.speechSynthesis.resume(); setPaused(false); setSpeaking(true); return; }
    window.speechSynthesis.cancel();
    chunksRef.current = splitText(text);
    chunkIndexRef.current = 0;
    setSpeaking(true);
    queueSpeech();
  };

  const toggle = () => {
    if (speaking && !paused) { window.speechSynthesis.pause(); setPaused(true); return; }
    if (paused) { window.speechSynthesis.resume(); setPaused(false); return; }
    play();
  };

  return (
    <div className="flex flex-wrap items-center justify-end gap-1" aria-label="Audio controls">
      <label className="inline-flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-500" htmlFor="speech-speed">
        <span>Speed</span>
        <input id="speech-speed" type="range" min="0.75" max="1.5" step="0.05" value={speed} onChange={(event) => { const nextSpeed = Number(event.target.value); setSpeed(nextSpeed); speedRef.current = nextSpeed; if (speaking && !paused) play(); }} className="h-1.5 w-20 cursor-pointer accent-primary-600" aria-label="Speech speed" />
        <span className="w-9 text-right font-bold text-primary-700">{speed.toFixed(2)}×</span>
      </label>
      <button type="button" onClick={toggle} className="inline-flex items-center gap-1.5 rounded-lg border border-primary-200 bg-primary-50 px-3 py-1.5 text-xs font-semibold text-primary-700 hover:bg-primary-100" aria-label={speaking && !paused ? 'Pause audio' : paused ? 'Resume audio' : 'Read aloud'}>
        {speaking && !paused ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        <Volume2 className="h-3.5 w-3.5" />
        {speaking && !paused ? 'Pause' : paused ? 'Resume' : 'Read aloud'}
      </button>
      {(speaking || paused) && <button type="button" onClick={stop} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50" aria-label="Stop audio"><Square className="h-3 w-3 fill-current" /> Stop</button>}
    </div>
  );
}
