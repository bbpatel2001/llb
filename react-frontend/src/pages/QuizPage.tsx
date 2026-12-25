import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { quizzesApi } from '@/lib/api';
import { Quiz, QuizQuestion, Question } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { ErrorMessage, LoadingSpinner } from '@/components';
import { getErrorMessage } from '@/lib/utils';
import { useLocale } from '@/context/LocaleContext';

function populatedQuestion(entry: QuizQuestion): Question | null {
  return typeof entry.questionId === 'object' ? entry.questionId : null;
}

export function QuizPage() {
  const { t } = useLocale();
  const { quizId } = useParams<{ quizId: string }>();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [startTime, setStartTime] = useState<string | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{
    score: number;
    totalMarks: number;
    percentage: string;
    feedback: string;
    correctAnswers?: number;
    totalQuestions?: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timedCount, setTimedCount] = useState(20);
  const [timedAvailability, setTimedAvailability] = useState<{ available: number; minimumRequired: number; canStart: boolean } | null>(null);

  useEffect(() => {
    if (authLoading) return;
    setLoading(true);
    setError(null);
    const request = quizId
      ? quizzesApi.getById(quizId).then((response) => setQuiz(response.data.quiz))
      : Promise.all([quizzesApi.getAll({ limit: 50 }), quizzesApi.timedAvailability()]).then(([quizResponse, availabilityResponse]) => { setQuizzes(quizResponse.data.quizzes || []); setTimedAvailability(availabilityResponse.data); });
    request
      .catch((requestError) => setError(getErrorMessage(requestError)))
      .finally(() => setLoading(false));
  }, [authLoading, quizId]);

  const startQuiz = async () => {
    if (!quiz) return;
    setWorking(true);
    setError(null);
    try {
      const response = await quizzesApi.start(quiz._id);
      setAttemptId(response.data.attemptId);
      setStartTime(response.data.startTime || new Date().toISOString());
      setTimeRemaining(Math.max(1, Number(response.data.duration || quiz.duration)) * 60);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setWorking(false);
    }
  };

  const createTimedExam = async () => {
    setWorking(true); setError(null);
    try {
      const response = await quizzesApi.createTimed(timedCount);
      navigate(`/quizzes/${response.data.quiz._id}`);
    } catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setWorking(false); }
  };

  const submitQuiz = useCallback(async () => {
    if (!attemptId || !quiz) return;
    setWorking(true);
    setError(null);
    try {
      const response = await quizzesApi.submit(attemptId);
      setResult(response.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setWorking(false);
    }
  }, [attemptId, quiz]);

  useEffect(() => {
    if (!attemptId || !startTime || !quiz || result) return;
    const tick = () => {
      const elapsed = Math.floor((Date.now() - new Date(startTime).getTime()) / 1000);
      const remaining = Math.max(0, Math.max(1, quiz.duration) * 60 - elapsed);
      setTimeRemaining(remaining);
      if (remaining === 0) void submitQuiz();
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [attemptId, quiz, result, startTime, submitQuiz]);

  const saveAnswer = async (questionId: string, selectedAnswer: string) => {
    setAnswers((current) => ({ ...current, [questionId]: selectedAnswer }));
    if (!attemptId) return;
    try {
      const response = await quizzesApi.submitAnswer(attemptId, questionId, selectedAnswer);
      if (response.data.expired) await submitQuiz();
    } catch (requestError) { setError(getErrorMessage(requestError)); }
  };

  const timerLabel = timeRemaining === null ? '' : `${Math.floor(timeRemaining / 60).toString().padStart(2, '0')}:${(timeRemaining % 60).toString().padStart(2, '0')}`;

  if (authLoading || loading) return <LoadingSpinner />;
  if (error) return <ErrorMessage message={error} onRetry={() => navigate(quizId ? `/quizzes/${quizId}` : '/quizzes')} />;

  if (!quizId) {
    return (
      <div className="space-y-6">
        <div><h1 className="text-3xl font-bold text-gray-900">{t('practiceTests')}</h1><p className="mt-2 text-gray-600">{t('choosePublishedQuiz')}</p></div>
        <div className="rounded-xl border border-primary-200 bg-primary-50 p-6 shadow-sm"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-widest text-primary-700">Personalized timed exam</p><h2 className="mt-1 text-2xl font-bold text-gray-900">Start a real countdown exam</h2><p className="mt-2 max-w-2xl text-sm text-gray-700">Generate an exam from your Semester {user?.llbSemester || 1} answerable questions. Answers save as you go and the exam submits automatically when time ends.</p>{timedAvailability && !timedAvailability.canStart && <p className="mt-3 text-sm font-semibold text-red-700">Unavailable: only {timedAvailability.available} verified answerable questions are available; at least {timedAvailability.minimumRequired} are required.</p>}</div><div className="flex items-center gap-2"><select value={timedCount} onChange={(event) => setTimedCount(Number(event.target.value))} disabled={!timedAvailability?.canStart} className="rounded-lg border border-primary-200 bg-white px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"><option value={10}>10 questions</option><option value={20}>20 questions</option><option value={30}>30 questions</option></select><button type="button" onClick={() => void createTimedExam()} disabled={working || !timedAvailability?.canStart} className="rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{working ? 'Preparing…' : timedAvailability?.canStart ? 'Start timed exam' : 'Not available'}</button></div></div></div>
        {quizzes.length === 0 ? (
          <div className="rounded-xl bg-white p-8 shadow-sm ring-1 ring-gray-100">
            <h2 className="text-xl font-semibold text-gray-900">{t('publishedTestsComingSoon')}</h2>
            <p className="mt-2 max-w-2xl leading-6 text-gray-600">There are no reviewed, published quizzes available yet. Start learning with the original study guides and question bank while practice tests are prepared from verified questions with answer options.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/questions" className="rounded-lg bg-primary-600 px-4 py-2.5 font-semibold text-white hover:bg-primary-700">{t('openQuestionBank')}</Link>
              <Link to="/study" className="rounded-lg border border-primary-200 px-4 py-2.5 font-semibold text-primary-700 hover:bg-primary-50">{t('studyOriginalGuides')}</Link>
              <Link to="/flashcards" className="rounded-lg border border-gray-300 px-4 py-2.5 font-semibold text-gray-700 hover:bg-gray-50">{t('reviewFlashcards')}</Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {quizzes.map((item) => (
              <Link key={item._id} to={`/quizzes/${item._id}`} className="rounded-lg bg-white p-6 shadow transition hover:shadow-md">
                <h2 className="text-xl font-semibold text-gray-900">{item.title}</h2>
                <p className="mt-2 text-sm text-gray-600">{item.subject} · Semester {item.semester} · {item.questions.length} questions</p>
                <p className="mt-4 text-sm text-primary-700">Start quiz →</p>
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (!quiz) return <div className="rounded-lg bg-white p-8 shadow">Quiz not found.</div>;
  if (result) {
    return (
      <div className="mx-auto max-w-2xl rounded-lg bg-white p-8 text-center shadow">
        <h1 className="text-3xl font-bold text-gray-900">Quiz complete</h1>
        <p className="mt-4 text-5xl font-bold text-primary-700">{result.percentage}%</p>
        <p className="mt-2 text-gray-700">{result.score} / {result.totalMarks}</p>
        {result.correctAnswers !== undefined && result.totalQuestions !== undefined && (
          <p className="mt-2 text-sm text-gray-600">Correct answers: {result.correctAnswers} of {result.totalQuestions}</p>
        )}
        <p className="mt-6 text-gray-600">{result.feedback}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/quiz-history" className="rounded border border-primary-700 px-4 py-2 font-semibold text-primary-700">View all attempts</Link>
          <Link to="/quizzes" className="rounded bg-primary-600 px-4 py-2 font-semibold text-white">Back to quizzes</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-3xl font-bold text-gray-900">{quiz.title}</h1><p className="mt-2 text-gray-600">{quiz.description} · {quiz.duration} minutes · {quiz.totalMarks} marks</p></div>{attemptId && !result && <div className={`rounded-xl px-4 py-3 text-center ${timeRemaining !== null && timeRemaining <= 60 ? 'bg-red-100 text-red-800' : 'bg-primary-50 text-primary-800'}`}><p className="text-xs font-semibold uppercase tracking-wide">Time remaining</p><p className="mt-1 font-mono text-2xl font-bold">{timerLabel}</p></div>}</div>
      {!attemptId ? (
        user ? <div className="rounded-lg bg-white p-8 text-center shadow"><button type="button" onClick={startQuiz} disabled={working} className="rounded bg-primary-600 px-6 py-3 font-semibold text-white disabled:opacity-50">{working ? 'Starting…' : 'Start Quiz'}</button></div>
          : <div className="rounded-lg bg-white p-8 text-center shadow"><h2 className="text-xl font-semibold text-gray-900">Ready to test yourself?</h2><p className="mt-2 text-gray-600">Sign in to start this quiz and save your result.</p><Link to="/login" state={{ from: `/quizzes/${quiz._id}` }} className="mt-4 inline-block rounded bg-primary-600 px-5 py-2.5 font-semibold text-white">Sign in to start</Link></div>
      ) : (
        <div className="space-y-4">
          {quiz.questions.map((entry, index) => {
            const question = populatedQuestion(entry);
            if (!question) return null;
            return (
              <div key={question._id} className="rounded-lg bg-white p-6 shadow">
                <p className="font-semibold text-gray-900">{index + 1}. {question.questionText}</p>
                <div className="mt-4 space-y-2">
                  {(question.options || []).map((option) => (
                    <label key={option.label} className="flex cursor-pointer gap-3 rounded border p-3 hover:bg-gray-50">
                      <input type="radio" name={question._id} value={option.label} checked={answers[question._id] === option.label} onChange={(event) => void saveAnswer(question._id, event.target.value)} />
                      <span>{option.label}. {option.text}</span>
                    </label>
                  ))}
                  {(!question.options || question.options.length === 0) && <p className="text-sm text-gray-500">This quiz question has no selectable options.</p>}
                </div>
              </div>
            );
          })}
          <button type="button" onClick={submitQuiz} disabled={working} className="rounded bg-green-600 px-6 py-3 font-semibold text-white disabled:opacity-50">{working ? 'Submitting…' : 'Submit Quiz'}</button>
        </div>
      )}
    </div>
  );
}
