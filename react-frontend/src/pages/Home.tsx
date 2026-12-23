import { ArrowRight, BookOpen, BrainCircuit, CheckCircle2, ClipboardList, GraduationCap, Layers3, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

const features = [
  { icon: ClipboardList, title: 'Question bank', text: 'Search questions by semester, subject, type, and keyword.' },
  { icon: GraduationCap, title: 'Syllabus-led study', text: 'Turn your university syllabus into a clear revision path.' },
  { icon: BrainCircuit, title: 'Practice that sticks', text: 'Use answers, quizzes, and flashcards to strengthen recall.' },
];

export function Home() {
  return (
    <div className="-mx-4 -mt-6 overflow-hidden bg-white sm:-mx-6 lg:-mx-8 lg:-mt-8">
      <section className="border-b border-slate-200 bg-gradient-to-br from-sky-50 via-white to-indigo-50 px-5 pb-20 pt-16 sm:px-10 sm:pb-24 sm:pt-24 lg:px-16">
        <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-primary-200 bg-white px-3 py-1.5 text-xs font-bold text-primary-700 shadow-sm"><Sparkles className="h-3.5 w-3.5" /> A clearer way to prepare for law exams</div>
            <h1 className="mt-7 max-w-2xl text-4xl font-black leading-[1.08] tracking-tight text-slate-950 sm:text-6xl">Study smarter. Write better. Feel ready.</h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">LLB Platform brings question papers, syllabi, answers, and practice tools into one calm, focused workspace.</p>
            <div className="mt-8 flex flex-wrap items-center gap-3"><Link to="/register" className="inline-flex items-center gap-2 rounded-xl bg-primary-700 px-5 py-3 font-bold text-white shadow-lg shadow-primary-700/20 transition hover:bg-primary-800">Start learning free <ArrowRight className="h-4 w-4" /></Link><Link to="/bar-enrollment" className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-5 py-3 font-semibold text-emerald-800 transition hover:bg-emerald-100">AIBE &amp; Bar Enrollment</Link><Link to="/study" className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-700 transition hover:border-primary-300 hover:text-primary-700">Explore the platform</Link></div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-500"><span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Structured for LLB students</span><span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Learn at your pace</span></div>
          </div>

          <div className="mx-auto w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/70"><div className="flex items-start justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-primary-600">Your study workspace</p><h2 className="mt-2 text-2xl font-black text-slate-900">Make progress visible.</h2></div><span className="rounded-xl bg-primary-50 p-3 text-primary-700"><BookOpen className="h-6 w-6" /></span></div><div className="mt-6 rounded-2xl bg-slate-50 p-4"><div className="flex items-center justify-between text-sm"><span className="font-semibold text-slate-700">This week</span><span className="font-bold text-primary-700">68%</span></div><div className="mt-3 h-2 rounded-full bg-slate-200"><div className="h-2 w-[68%] rounded-full bg-primary-600" /></div><p className="mt-3 text-xs leading-5 text-slate-500">Keep a steady rhythm across reading, recall, and practice.</p></div><div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-2xl border border-slate-100 bg-white p-4"><ClipboardList className="h-5 w-5 text-primary-600" /><p className="mt-3 text-2xl font-black text-slate-900">8k+</p><p className="text-xs text-slate-500">Questions</p></div><div className="rounded-2xl border border-slate-100 bg-white p-4"><Layers3 className="h-5 w-5 text-emerald-600" /><p className="mt-3 text-2xl font-black text-slate-900">6</p><p className="text-xs text-slate-500">Semesters</p></div></div></div>
        </div>
      </section>

      <section className="border-b border-slate-200 bg-white px-5 py-8 sm:px-10 lg:px-16"><div className="mx-auto grid max-w-5xl gap-6 text-center sm:grid-cols-3"><div><p className="text-3xl font-black text-slate-950">8,000+</p><p className="mt-1 text-sm text-slate-500">Questions to explore</p></div><div><p className="text-3xl font-black text-slate-950">100+</p><p className="mt-1 text-sm text-slate-500">Question papers</p></div><div><p className="text-3xl font-black text-slate-950">6</p><p className="mt-1 text-sm text-slate-500">LLB semesters</p></div></div></section>

      <section id="features" className="bg-slate-50 px-5 py-20 sm:px-10 lg:px-16"><div className="mx-auto max-w-6xl"><div className="max-w-xl"><p className="text-xs font-black uppercase tracking-[0.2em] text-primary-700">Everything in one place</p><h2 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">A simpler study routine.</h2><p className="mt-4 leading-7 text-slate-600">Spend less time deciding what to open next and more time learning the law.</p></div><div className="mt-10 grid gap-5 md:grid-cols-3">{features.map(({ icon: Icon, title, text }) => <article key={title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-700"><Icon className="h-5 w-5" /></span><h3 className="mt-5 text-lg font-bold text-slate-900">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{text}</p></article>)}</div></div></section>

      <section className="border-b border-slate-200 bg-gradient-to-r from-slate-900 to-primary-900 px-5 py-12 text-white sm:px-10 lg:px-16">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <span className="inline-block rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-300">New: AIBE &amp; State Bar</span>
            <h2 className="mt-2 text-2xl font-black sm:text-3xl">Preparing for AIBE &amp; Bar Council Enrollment?</h2>
            <p className="mt-2 text-sm text-slate-200 sm:text-base">Step-by-step State Bar &amp; AIBE guide, Bare Act strategy, downloadable checklists, and 100-question syllabus-weighted mock tests in 8 languages.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/bar-enrollment" className="rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-slate-900 transition hover:bg-slate-100">Read AIBE Guide</Link>
            <Link to="/bar-enrollment/practice" className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-600">Take AIBE Mock Test</Link>
          </div>
        </div>
      </section>

      <section id="study-loop" className="px-5 py-20 sm:px-10 lg:px-16"><div className="mx-auto max-w-6xl"><div className="flex flex-col justify-between gap-8 md:flex-row md:items-end"><div className="max-w-xl"><p className="text-xs font-black uppercase tracking-[0.2em] text-primary-700">A practical study loop</p><h2 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">From syllabus to confidence.</h2></div><p className="max-w-md leading-7 text-slate-600">Choose a topic, understand the principle, practise the question, and return stronger next time.</p></div><div className="mt-10 grid gap-4 border-t border-slate-200 pt-6 sm:grid-cols-4">{['Discover', 'Understand', 'Practise', 'Improve'].map((step, index) => <div key={step} className="relative"><p className="text-xs font-black tracking-widest text-primary-600">0{index + 1}</p><h3 className="mt-3 text-lg font-bold text-slate-900">{step}</h3><div className="mt-4 h-1 w-12 rounded-full bg-primary-600" /></div>)}</div></div></section>

      <section className="bg-primary-700 px-5 py-16 text-center text-white sm:px-10"><h2 className="text-3xl font-black sm:text-4xl">Ready to make study time count?</h2><p className="mx-auto mt-4 max-w-lg text-primary-100">Create a free account and bring your syllabus, questions, and practice together.</p><Link to="/register" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 font-bold text-primary-700 transition hover:bg-primary-50">Create your account <ArrowRight className="h-4 w-4" /></Link></section>
    </div>
  );
}
