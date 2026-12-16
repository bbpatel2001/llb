import { BookOpen, Sparkles } from 'lucide-react';

export function BrandMark({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  return <span className={`flex items-center gap-2.5 ${light ? 'text-white' : 'text-primary-700'}`}><span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary-700 to-cyan-500 text-white shadow-sm"><BookOpen className="h-5 w-5" aria-hidden="true" /><Sparkles className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full bg-white p-0.5 text-cyan-600" aria-hidden="true" /></span>{!compact && <span className="text-lg font-extrabold tracking-tight">LLB Platform</span>}</span>;
}
