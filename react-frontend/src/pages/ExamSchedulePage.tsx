import { CalendarDays, MapPin, Printer, ShieldCheck } from 'lucide-react';

const examSchedule = [
  {
    date: 'Saturday, 02 January 2027',
    code: '101',
    subject: 'Law of Torts Including M.V. Accident & Consumer Protection Act',
  },
  {
    date: 'Monday, 04 January 2027',
    code: '102',
    subject: 'Criminal Law — Paper I (Bharatiya Nyaya Sanhita, 2023: Chapters I to VI) (NEW)',
    note: 'Criminal Law — Paper I (General Principles of Indian Penal Code) (OLD)',
  },
  {
    date: 'Tuesday, 05 January 2027',
    code: '103',
    subject: 'Criminal Law — Paper II (Bharatiya Nyaya Sanhita, 2023: Chapters VII to XX) (NEW)',
    note: 'Criminal Law — Paper II (Specific Offences) (OLD)',
  },
  { date: 'Wednesday, 06 January 2027', code: '104', subject: 'Law of Contract — Paper I' },
  { date: 'Thursday, 07 January 2027', code: '105', subject: 'Special Contract' },
  { date: 'Friday, 08 January 2027', code: '106-F', subject: 'Constitutional History of India' },
  { date: 'Monday, 11 January 2027', code: '107-K', subject: 'Use of Law Journals and Legal Software' },
];

const centres = [
  ['01', '—', 'Ahmedabad', 'Places will be declared later on'],
  ['16', '064', 'Dholka', '64-R.D. Shah Arts & V.D. Shah Commerce College'],
  ['22', '131', 'Kalol (NG)', '131-Shah C K Municipal Commerce College'],
  ['41', '072', 'Virangam', '72-C.M. Desai Arts & Commerce College'],
  ['43', '—', 'Gandhinagar', 'Places will be declared later on'],
];

const semesterSchedules = [
  { semester: 1, cycle: 'January 2027', status: 'Current timetable published', detail: 'Detailed programme shown below.', current: true },
  { semester: 2, cycle: 'May 2026', status: 'Previous cycle listed', detail: 'No January 2027 Semester II timetable was found in the current public listing.' },
  { semester: 3, cycle: 'October 2026', status: 'Previous cycle listed', detail: 'No newer Semester III timetable was found in the current public listing.' },
  { semester: 4, cycle: 'April 2026', status: 'Previous cycle listed', detail: 'No January 2027 Semester IV timetable was found in the current public listing.' },
  { semester: 5, cycle: 'October 2026', status: 'Previous cycle listed', detail: 'No newer Semester V timetable was found in the current public listing.' },
  { semester: 6, cycle: 'April 2026', status: 'Previous cycle listed', detail: 'No January 2027 Semester VI timetable was found in the current public listing.' },
];

export function ExamSchedulePage() {
  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-primary-900 to-primary-700 px-6 py-8 text-white shadow-xl sm:px-10 sm:py-10">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-primary-200">
              <CalendarDays className="h-4 w-4" aria-hidden="true" /> Public exam information
            </p>
            <h1 className="mt-3 text-3xl font-black leading-tight sm:text-4xl">LL.B. Semester I Examination Schedule</h1>
            <p className="mt-3 text-lg font-semibold text-primary-100">January 2027 · Gujarat University</p>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-primary-100">
              The written examination is scheduled from 2:00 p.m. to 4:30 p.m. Candidates should be present at their examination place at least fifteen minutes before the start of the paper.
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/20 transition hover:bg-white/20"
          >
            <Printer className="h-4 w-4" aria-hidden="true" /> Print schedule
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
        <p className="font-bold">Important examination instructions</p>
        <p className="mt-1">Candidates are forbidden from carrying books, papers, handwritten or printed material, programmable calculators, mobile phones, electronic instruments, or pagers into the examination hall.</p>
      </section>

      <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary-700">LL.B. three-year course</p>
            <h2 className="mt-1 text-xl font-black text-slate-950">All six semester schedule status</h2>
          </div>
          <a href="https://www1.gujaratuniversity.ac.in/custom/student/examination-schedule" target="_blank" rel="noreferrer" className="text-sm font-semibold text-primary-700 hover:text-primary-900">Open Gujarat University schedule portal ↗</a>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {semesterSchedules.map((schedule) => (
            <div key={schedule.semester} className={`rounded-xl border p-4 ${schedule.current ? 'border-primary-200 bg-primary-50' : 'border-slate-200 bg-slate-50'}`}>
              <div className="flex items-center justify-between gap-3">
                <p className="font-bold text-slate-950">Semester {schedule.semester}</p>
                <span className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-wide ${schedule.current ? 'bg-primary-700 text-white' : 'bg-slate-200 text-slate-600'}`}>{schedule.cycle}</span>
              </div>
              <p className="mt-3 text-xs font-semibold text-slate-700">{schedule.status}</p>
              <p className="mt-1 text-xs leading-5 text-slate-500">{schedule.detail}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        <div className="border-b border-slate-200 px-5 py-5 sm:px-7">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary-700">Written examination</p>
          <h2 className="mt-1 text-xl font-black text-slate-950">LL.B. Semester I · 2:00 p.m. to 4:30 p.m.</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3 sm:px-7">Day &amp; date</th>
                <th className="px-5 py-3">Paper</th>
                <th className="px-5 py-3 sm:px-7">Subject</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {examSchedule.map((paper) => (
                <tr key={paper.date} className="align-top hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-900 sm:px-7">{paper.date}</td>
                  <td className="whitespace-nowrap px-5 py-4 font-bold text-primary-700">{paper.code}</td>
                  <td className="px-5 py-4 text-slate-700 sm:px-7">
                    <p>{paper.subject}</p>
                    {paper.note && <p className="mt-1 text-xs leading-5 text-slate-500">Also listed in the notice: {paper.note}</p>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-5 sm:px-7">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-700"><MapPin className="h-5 w-5" aria-hidden="true" /></span>
          <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-primary-700">Examination centres</p><h2 className="mt-1 text-xl font-black text-slate-950">LL.B. Semester I centre list</h2></div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500"><tr><th className="px-5 py-3 sm:px-7">Sr. no.</th><th className="px-5 py-3">Centre code</th><th className="px-5 py-3">College code</th><th className="px-5 py-3">City</th><th className="px-5 py-3 sm:px-7">College / place</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{centres.map((centre, index) => <tr key={centre[0]}><td className="px-5 py-3 text-slate-600 sm:px-7">({index + 1})</td>{centre.map((value, valueIndex) => <td key={`${centre[0]}-${valueIndex}`} className="px-5 py-3 text-slate-700">{value}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </section>

      <section className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm leading-6 text-slate-600">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary-700" aria-hidden="true" />
        <p><span className="font-bold text-slate-900">Source notice:</span> Gujarat University, Notification No. Exam.-4-A/22350/2026, Programme of the Bachelor of Law Semester-I Examination, dated 19 December 2026. The semester status cards reflect the latest publicly indexed schedule windows I found; please confirm any later timetable, correction, or centre update with the University.</p>
      </section>
    </div>
  );
}
