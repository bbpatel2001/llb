import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Answer, Question } from '@/types';
import { AdminQuestionEditor } from './AdminQuestionEditor';
import { AnswerReviewPanel } from './Answers/AnswerReviewPanel';
import { AdminRelatedQuestionsPanel } from './AdminRelatedQuestionsPanel';
import { AdminTranslationPanel } from './Answers/AdminTranslationPanel';
import { TextToSpeechButton } from './Answers/TextToSpeechButton';
import { QuestionSuggestionPanel } from './QuestionSuggestionPanel';
import { StudyActions } from './StudyActions';
import { User } from '@/types';
import { cleanQuestionText } from '@/lib/questionText';

type AnswerMarkBand = '5' | '15' | '20-25';

function answerText(answer: Answer): string {
  return (answer.text || answer.answer || '').replace(/\r/g, '').trim();
}

function answerParagraphs(answer: Answer): string[] {
  return answerText(answer)
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim().replace(/^#{1,6}\s+/, '').replace(/\*\*(.*?)\*\*/g, '$1'))
    .filter(Boolean);
}

function isTopicHeading(value: string): boolean {
  const text = value.trim().replace(/^#{1,6}\s+/, '');
  if (text.split('\n').length !== 1 || text.length === 0 || text.length > 110) return false;
  if (/^(?:(?:\d+|[૦૧૨૩૪૫૬૭૮૯]+)(?:\.\d+)*[.)]?\s+|(?:પ્રસ્તાવના|નિષ્કર્ષ|પરિચય|સંદર્ભસૂચિ|આવશ્યક તત્વો|મુખ્ય મુદ્દાઓ|કાયદાકીય જોગવાઈઓ|નોકરી દરમ્યાન થયેલું કાર્ય|નોકરી અને સ્વતંત્ર કોન્ટ્રાક્ટર)\s*$)/i.test(text)) return true;
  if (/[.!?:;।]$/.test(text) || text.includes(',')) return false;
  const words = text.split(/\s+/).filter(Boolean);
  return words.length <= 10 && text.length <= 80;
}

function bandAnswer(answers: Answer[], band: AnswerMarkBand): Answer | undefined {
  if (band === '5') return answers.find((a) => a.type === 'short' && a.targetMarks === 5) || answers.find((a) => a.type === 'short');
  if (band === '15') return answers.find((a) => a.type === 'long' && a.targetMarks === 15) || answers.find((a) => a.type === 'long' && a.targetMarks == null);
  return answers.find((a) => a.type === 'long' && (a.targetMarks === 20 || a.targetMarks === 25)) || answers.find((a) => a.type === 'long');
}

export function QuestionDesignPreview({
  question,
  answers,
  locale,
  isAdmin,
  languageFallback,
  onQuestionChanged,
  onAnswersChanged,
  questionId,
  user,
  preparing,
  onPrepareAnswer,
  onRelatedQuestionsChanged,
  previousQuestion,
  nextQuestion,
  navigationSearch,
}: {
  question: Question;
  answers: Answer[];
  locale: string;
  isAdmin: boolean;
  languageFallback: boolean;
  onQuestionChanged: (question: Question) => void;
  onAnswersChanged: (answers: Answer[]) => void;
  questionId: string;
  user?: User | null;
  preparing: boolean;
  onPrepareAnswer: (kind: 'short' | 'long') => void;
  onRelatedQuestionsChanged: (relatedQuestions: NonNullable<Question['relatedQuestions']>) => void;
  previousQuestion?: { _id: string; questionNumber?: string };
  nextQuestion?: { _id: string; questionNumber?: string };
  navigationSearch?: string;
}) {
  const [band, setBand] = useState<AnswerMarkBand>('20-25');
  const isGujarati = locale === 'gu';
  const answer = bandAnswer(answers, band);
  const related = question.relatedQuestions || [];
  const isSharedAnswer = Boolean(answer?.questionId && String(answer.questionId) !== String(question._id));
  const sharedAnswerQuestion = isSharedAnswer ? related.find((item) => String(item._id) === String(answer?.questionId)) : undefined;
  const text = cleanQuestionText(question.questionTextTranslations?.[locale] || (isGujarati ? question.questionTextGu : undefined) || question.questionText);
  const monthNames: Record<string, string> = isGujarati
    ? { January: 'જાન્યુઆરી', February: 'ફેબ્રુઆરી', March: 'માર્ચ', April: 'એપ્રિલ', May: 'મે', June: 'જૂન', July: 'જુલાઈ', August: 'ઑગસ્ટ', September: 'સપ્ટેમ્બર', October: 'ઑક્ટોબર', November: 'નવેમ્બર', December: 'ડિસેમ્બર' }
    : {};
  const occurrenceLabel = (item: { paper?: { examMonth?: string; year?: number } | null }) => {
    if (!item.paper?.year) return '';
    const month = item.paper.examMonth || '';
    return `${isGujarati ? monthNames[month] || month : month.slice(0, 3)}-${item.paper.year}`;
  };
  const examOccurrences = Array.from(new Set([occurrenceLabel(question), ...related.map(occurrenceLabel)].filter(Boolean)));
  const answerBlocks = answer ? answerParagraphs(answer) : [];
  const comparisonHeadingIndex = answerBlocks.findIndex((block) => /^(?:9\.|9\s+).*?(?:તુલનાત્મક કોષ્ટક|comparative table)/i.test(block));
  const comparisonEndIndex = comparisonHeadingIndex >= 0
    ? answerBlocks.findIndex((block, index) => index > comparisonHeadingIndex && /^(?:10\.|10\s+)/.test(block))
    : -1;
  const answerHeadings = answerBlocks
    .map((paragraph, index) => ({ paragraph, index }))
    .filter(({ paragraph, index }) => {
      if (comparisonHeadingIndex >= 0 && index > comparisonHeadingIndex && (comparisonEndIndex < 0 || index < comparisonEndIndex)) {
        return false;
      }
      return index === comparisonHeadingIndex || isTopicHeading(paragraph);
    });
  const comparisonValues = comparisonHeadingIndex >= 0
    ? answerBlocks.slice(comparisonHeadingIndex + 1, comparisonEndIndex > comparisonHeadingIndex ? comparisonEndIndex : undefined)
    : [];
  const comparisonRows = comparisonValues.length >= 4
    ? Array.from({ length: Math.floor(comparisonValues.length / 4) }, (_, index) => comparisonValues.slice(index * 4, index * 4 + 4))
    : [];

  return (
    <div className="mx-auto max-w-6xl space-y-4 sm:space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded-full bg-blue-100 px-3 py-1 text-blue-800">{isGujarati ? 'વિસ્તૃત જવાબ' : 'Long answer'}</span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">{question.marks} {isGujarati ? 'ગુણ' : 'marks'}</span>
            {isAdmin && <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-900">ADMIN DESIGN PREVIEW</span>}
          </div>
          <span className="text-xs text-slate-500">{isGujarati ? 'પ્રશ્ન-વિશિષ્ટ જવાબ' : 'Question-specific answer'}</span>
        </div>
        <h1 className="mt-4 max-w-4xl break-words text-xl font-bold leading-relaxed text-slate-950 sm:text-2xl">{text}</h1>
        <p className="mt-2 text-sm text-slate-600">{isGujarati ? 'સેમેસ્ટર' : 'Semester'} {question.semester} · {question.subject}</p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-800">{isGujarati ? 'યુનિવર્સિટી' : 'University'}: {question.paper?.university || 'GU'}</span>
          {examOccurrences.length > 1
            ? <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">{isGujarati ? 'પરીક્ષા સત્રો' : 'Exam sessions'}: {examOccurrences.join(', ')}</span>
            : question.paper?.year && <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">{isGujarati ? 'પરીક્ષા' : 'Exam'}: {isGujarati ? monthNames[question.paper.examMonth || ''] || question.paper.examMonth : question.paper.examMonth || ''} {question.paper.year}</span>}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <main className="min-w-0 space-y-5">
          <section className="rounded-2xl border border-blue-200 bg-blue-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-blue-800">{isGujarati ? 'ઝડપી સારાંશ' : 'Quick overview'}</p>
                <p className="mt-1 text-sm text-blue-950">{isGujarati ? 'ગુણ પ્રમાણે જવાબ પસંદ કરો અને સ્પષ્ટ વિભાગોમાં વાંચો.' : 'Choose the mark band and read the answer through clear sections.'}</p>
              </div>
              <div className="flex w-full overflow-x-auto rounded-lg bg-white p-1 shadow-sm sm:w-auto" role="tablist" aria-label="Answer length">
                {(['5', '15', '20-25'] as AnswerMarkBand[]).map((item) => (
                  <button key={item} type="button" onClick={() => setBand(item)} className={`shrink-0 rounded-md px-3 py-2 text-xs font-semibold ${band === item ? 'bg-blue-600 text-white' : 'text-slate-700 hover:bg-slate-100'}`}>
                    {item === '20-25' ? '20/25' : item} {isGujarati ? 'ગુણ' : 'marks'}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {languageFallback && isGujarati && <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">ગુજરાતી જવાબ ઉપલબ્ધ નથી; English જવાબ દર્શાવવામાં આવ્યો છે.</div>}

          {answer ? (
            <article data-answer-start="true" className="scroll-mt-20 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{isGujarati ? 'સંપૂર્ણ જવાબ' : 'Complete answer'}</p>
                  <h2 className="mt-1 text-lg font-bold text-slate-950">{band === '20-25' ? '20/25' : band} {isGujarati ? 'ગુણનો જવાબ' : 'marks answer'}</h2>
                </div>
                <div className="flex flex-wrap gap-2 text-xs font-semibold">
                  {isSharedAnswer && <span className="rounded-full bg-purple-100 px-3 py-1 text-purple-800">{isGujarati ? 'સમાન પ્રશ્નનો લિંક કરેલો જવાબ' : 'Shared answer from an equivalent question'}</span>}
                  {answer.wordCount && <span className="rounded-full bg-white px-3 py-1 text-slate-700 ring-1 ring-slate-200">{answer.wordCount} {isGujarati ? 'શબ્દો' : 'words'}</span>}
                  {answer.contentStorage?.provider === 'r2' && <span className="rounded-full bg-indigo-100 px-3 py-1 text-indigo-800">R2</span>}
                  {answer.verified && <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-800">{isGujarati ? 'ચકાસેલ' : 'Verified'}</span>}
                </div>
              </header>
              {isSharedAnswer && <div className="border-b border-purple-100 bg-purple-50 px-5 py-3 text-sm text-purple-900 sm:px-8">{isGujarati ? 'આ જ canonical answer સમાન યુનિવર્સિટી પ્રશ્ન સાથે જોડાયેલો છે.' : 'This canonical answer is shared with an equivalent university question.'}{sharedAnswerQuestion && <Link className="ml-1 font-semibold underline" to={`/questions/${sharedAnswerQuestion._id}`}>{isGujarati ? 'મૂળ પ્રશ્ન જુઓ' : 'View linked question'}</Link>}</div>}
              <div className="border-b border-slate-100 px-5 py-4 text-sm leading-7 text-slate-700">{isGujarati ? 'મુખ્ય મુદ્દાઓ અને કાયદાકીય જોગવાઈઓ સાથે પરીક્ષા માટે તૈયાર કરેલો જવાબ.' : 'Exam-ready answer with the key legal provisions and analysis.'}</div>
              <div className="space-y-4 px-5 py-6 text-[1.02rem] leading-8 text-slate-800 sm:px-8">
                <div className="flex justify-end">
                  <TextToSpeechButton text={`${text}.\n\n${answerText(answer)}`} language={locale} />
                </div>
                {answerBlocks.map((paragraph, index) => {
                  if (comparisonHeadingIndex >= 0 && index > comparisonHeadingIndex && (comparisonEndIndex < 0 || index < comparisonEndIndex)) return null;
                  if (index === comparisonHeadingIndex) {
                    return <div key={index}>
                      <h3 id={`answer-section-${index}`} className="mt-6 scroll-mt-20 rounded-lg border-l-4 border-blue-600 bg-blue-50 px-4 py-3 text-lg font-bold text-slate-950 first:mt-0">{paragraph}</h3>
                      {comparisonRows.length > 0 && <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200"><table className="min-w-full border-collapse text-left text-sm"><thead className="bg-slate-100"><tr>{comparisonRows[0].map((cell, cellIndex) => <th key={cellIndex} className="border-b border-slate-200 px-4 py-3 font-bold text-slate-900">{cell}</th>)}</tr></thead><tbody>{comparisonRows.slice(1).map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex} className="border-t border-slate-200 px-4 py-3 align-top text-slate-700">{cell}</td>)}</tr>)}</tbody></table></div>}
                    </div>;
                  }
                  return isTopicHeading(paragraph)
                    ? <h3 id={`answer-section-${index}`} className="mt-6 scroll-mt-20 rounded-lg border-l-4 border-blue-600 bg-blue-50 px-4 py-3 text-lg font-bold text-slate-950 first:mt-0">{paragraph}</h3>
                    : <p key={index}>{paragraph}</p>;
                })}
              </div>
              <div className="px-5 pb-5 sm:px-8">
                <AnswerReviewPanel answer={answer} onAnswerUpdated={(updatedAnswer) => onAnswersChanged(answers.map((item) => item._id === updatedAnswer._id ? updatedAnswer : item))} />
              </div>
            </article>
          ) : <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center text-amber-900">
            <p>{isGujarati ? 'આ ગુણ માટે જવાબ ઉપલબ્ધ નથી.' : 'No answer is available for this mark band.'}</p>
            {((band === '5' && (question.marks || 0) <= 5) || (band !== '5' && (question.marks || 0) > 5)) && (
              <button type="button" disabled={preparing} onClick={() => onPrepareAnswer(band === '5' ? 'short' : 'long')} className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                {preparing ? (isGujarati ? 'જવાબ તૈયાર થઈ રહ્યો છે…' : 'Preparing answer…') : (isGujarati ? 'જવાબ તૈયાર કરો' : 'Prepare answer')}
              </button>
            )}
          </div>}
        </main>

        <aside className="space-y-5 lg:sticky lg:top-5 lg:max-h-[calc(100vh-2.5rem)] lg:self-start lg:overflow-y-auto">
          {answerHeadings.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-sm font-bold text-slate-950">{isGujarati ? 'આ જવાબમાં' : 'In this answer'}</h2>
              <nav className="mt-3 space-y-2 text-sm text-slate-700" aria-label={isGujarati ? 'આ જવાબમાં' : 'In this answer'}>
                {answerHeadings.map(({ paragraph, index }, headingIndex) => (
                  <a key={index} href={`#answer-section-${index}`} className="flex gap-2 rounded-md px-1.5 py-1 transition-colors hover:bg-blue-50 hover:text-blue-700">
                    <span className="shrink-0 font-bold text-blue-600">{headingIndex + 1}.</span>
                    <span className="leading-snug">{paragraph}</span>
                  </a>
                ))}
              </nav>
            </section>
          )}
          <section className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4">
            <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-bold text-indigo-950">{isGujarati ? 'સંબંધિત પરીક્ષા પ્રશ્નો' : 'Related exam questions'}</h2><span className="rounded-full bg-white px-2 py-1 text-xs font-bold text-indigo-800">{related.length}</span></div>
            <p className="mt-2 text-xs leading-5 text-indigo-900">{isGujarati ? 'સંબંધિત પ્રશ્નો સમાન જવાબ ધરાવે તે જરૂરી નથી.' : 'Related questions do not automatically share the same answer.'}</p>
            <div className="mt-3 space-y-2">{related.map((item) => <Link key={item._id} to={`/questions/${item._id}`} className="block rounded-lg bg-white p-3 text-xs font-semibold text-indigo-900 ring-1 ring-indigo-100 hover:ring-indigo-400">{item.questionNumber} · {item.paper?.year}<br />{isGujarati ? item.questionTextGu || item.questionText : item.questionText}</Link>)}</div>
          </section>
        </aside>
      </div>

      <StudyActions targetType="question" targetId={question._id} />
      {user && !isAdmin && <QuestionSuggestionPanel questionId={questionId} user={user} />}
      <AdminTranslationPanel questionId={questionId} />
      {isAdmin && (
        <>
          <AdminRelatedQuestionsPanel question={question} onChanged={onRelatedQuestionsChanged} />
          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4"><p className="text-xs font-bold uppercase tracking-wide text-amber-900">Admin-only controls</p><p className="mt-1 text-sm text-amber-950">Edit the question, metadata, answer content, or review status below.</p><div className="mt-3"><AdminQuestionEditor question={question} answers={answers} onQuestionChanged={onQuestionChanged} onAnswersChanged={onAnswersChanged} /></div></section>
        </>
      )}
      <nav className="flex items-center justify-between gap-3 border-t border-slate-200 pt-4" aria-label={isGujarati ? 'પ્રશ્ન નેવિગેશન' : 'Question navigation'}>
        {previousQuestion ? <Link to={`/questions/${previousQuestion._id}${navigationSearch || ''}`} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:border-blue-400 hover:text-blue-700">← {isGujarati ? 'પાછલો પ્રશ્ન' : 'Previous question'}</Link> : <span />}
        {nextQuestion ? <Link to={`/questions/${nextQuestion._id}${navigationSearch || ''}`} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:border-blue-400 hover:text-blue-700">{isGujarati ? 'આગળનો પ્રશ્ન' : 'Next question'} →</Link> : <span />}
      </nav>
    </div>
  );
}
