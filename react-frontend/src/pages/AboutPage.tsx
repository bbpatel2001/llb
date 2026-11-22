import { ArrowRight, BookOpen, CheckCircle2, GraduationCap, ShieldCheck, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

const principles = [
  { icon: GraduationCap, title: 'Built around real study needs', text: 'The platform brings together question papers, syllabi, answers, and practice in one place.' },
  { icon: Sparkles, title: 'Useful technology', text: 'AI-assisted tools are used to make difficult material easier to understand and revise.' },
  { icon: ShieldCheck, title: 'Responsible learning', text: 'Content is designed to support learning, while official sources remain the authority for legal research.' },
];

export function AboutPage() {
  return <div className="space-y-16">
    <section className="rounded-3xl bg-gradient-to-br from-primary-900 via-primary-800 to-slate-900 px-6 py-16 text-white shadow-xl sm:px-12 sm:py-20"><div className="max-w-3xl"><div className="flex items-center gap-3 text-cyan-300"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10"><BookOpen className="h-5 w-5" /></span><span className="text-sm font-bold uppercase tracking-[0.18em]">About LLB Platform</span></div><h1 className="mt-7 text-4xl font-black leading-tight sm:text-5xl">A calmer, clearer way to prepare for law exams.</h1><p className="mt-6 max-w-2xl text-lg leading-8 text-primary-100">LLB Platform helps students move from a broad syllabus to focused understanding, deliberate practice, and greater confidence.</p></div></section>

    <section className="mx-auto max-w-4xl"><p className="text-sm font-bold uppercase tracking-[0.18em] text-primary-700">Our purpose</p><h2 className="mt-3 text-3xl font-black text-slate-950">Make serious legal study easier to organise.</h2><p className="mt-5 text-lg leading-8 text-slate-600">Law students often work across question papers, course outlines, notes, and practice material. LLB Platform brings those study moments together so learners can find the right starting point, understand the topic, and practise what they have learned.</p><p className="mt-5 text-lg leading-8 text-slate-600">The goal is not to replace reading, teaching, or authoritative legal sources. It is to give students a practical study workspace that helps them use their time well.</p></section>

    <section><div className="mx-auto max-w-6xl"><div className="grid gap-5 md:grid-cols-3">{principles.map(({ icon: Icon, title, text }) => <article key={title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-700"><Icon className="h-5 w-5" /></span><h2 className="mt-5 text-lg font-bold text-slate-900">{title}</h2><p className="mt-3 text-sm leading-6 text-slate-600">{text}</p></article>)}</div></div></section>

    <section className="mx-auto max-w-4xl rounded-2xl border border-emerald-200 bg-emerald-50 p-6 sm:p-8"><div className="flex items-start gap-4"><CheckCircle2 className="mt-1 h-6 w-6 shrink-0 text-emerald-700" /><div><h2 className="text-xl font-bold text-emerald-950">A study companion, not a substitute for legal advice</h2><p className="mt-3 leading-7 text-emerald-900">The platform is for education and exam preparation. Always verify current law, legislation, and case authorities from reliable official sources.</p></div></div></section>

    <section className="rounded-2xl bg-slate-100 px-6 py-12 text-center sm:px-10"><p className="text-sm font-bold uppercase tracking-[0.18em] text-primary-700">The team behind the platform</p><h2 className="mt-3 text-2xl font-black text-slate-950">Managed by Xeevi Computer Systems (OPC) P. L.</h2><p className="mx-auto mt-4 max-w-2xl leading-7 text-slate-600">We are building practical digital tools that help learners organise knowledge, practise consistently, and make progress visible.</p><Link to="/contact" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-primary-700 px-5 py-3 font-bold text-white transition hover:bg-primary-800">Contact us <ArrowRight className="h-4 w-4" /></Link></section>
  </div>;
}
