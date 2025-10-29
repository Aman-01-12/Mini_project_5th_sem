import { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { attemptService } from '../../services/attempt.service';
import { quizService } from '../../services/quiz.service';
import { format } from 'date-fns';
import type { QuizAttempt } from '../../types';

export default function ResultsPage() {
  const { profile } = useAuth();
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [quizNames, setQuizNames] = useState<Record<string, string>>({});
  const [attemptNumbers, setAttemptNumbers] = useState<Record<string, number>>({});
  const [quizTotals, setQuizTotals] = useState<Record<string, number | null>>({});

  useEffect(() => {
    loadAttempts();
  }, [profile]);

  const loadAttempts = async () => {
    if (!profile) return;
    try {
      const data = await attemptService.getAttemptsByStudent(profile.id);
      setAttempts(data);
    } catch (error) {
      console.error('Error loading attempts:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const loadQuizNames = async () => {
      try {
        const ids = Array.from(new Set(attempts.map((a: any) => a.quiz_id).filter(Boolean)));
        const map: Record<string, string> = {};
        await Promise.all(
          ids.map(async (id) => {
            try {
              const q = await quizService.getQuiz(id);
              map[id] = q?.title || q?.name || 'Unknown Quiz';
            } catch {
              map[id] = 'Unknown Quiz';
            }
          })
        );
        setQuizNames(map);
      } catch (e) {
        console.error('Failed to load quiz names', e);
      }
    };

    if (attempts && attempts.length) loadQuizNames();
  }, [attempts]);

    // load quiz total marks for percentage calculation
    useEffect(() => {
      const loadQuizTotals = async () => {
        try {
          const ids = Array.from(new Set(attempts.map((a: any) => a.quiz_id).filter(Boolean)));
          if (!ids.length) return;

          const map: Record<string, number | null> = {};
          await Promise.all(
            ids.map(async (id) => {
              try {
                const total = await quizService.getQuizTotal(id);
                map[id] = total;
              } catch {
                map[id] = null;
              }
            })
          );

          setQuizTotals(map);
        } catch (e) {
          console.error('Failed to load quiz totals', e);
        }
      };

      loadQuizTotals();
    }, [attempts]);

  // compute attempt numbers per student+quiz for results list
  useEffect(() => {
    if (!attempts?.length) {
      setAttemptNumbers({});
      return;
    }
    const groups: Record<string, any[]> = {};
    for (const a of attempts) {
      const key = `${a.student_id}||${a.quiz_id}`;
      groups[key] = groups[key] || [];
      groups[key].push(a);
    }
    const numbers: Record<string, number> = {};
    Object.values(groups).forEach((group) => {
      group.sort((x: any, y: any) => {
        const xa = x.started_at || x.submitted_at || x.id;
        const ya = y.started_at || y.submitted_at || y.id;
        if (xa < ya) return -1;
        if (xa > ya) return 1;
        return 0;
      });
      group.forEach((attemptItem: any, idx: number) => {
        numbers[attemptItem.id] = attemptItem.attempt_number || idx + 1;
      });
    });
    setAttemptNumbers(numbers);
  }, [attempts]);

  if (loading) {
    return <div className="text-center py-8">Loading results...</div>;
  }

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-6">My Results</h2>

      {attempts.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg shadow">
          <p className="text-gray-500">No quiz attempts yet.</p>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Quiz
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Attempt
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Score
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Date
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {attempts.map((attempt) => (
                <tr key={attempt.id}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {quizNames[attempt.quiz_id] || attempt.quiz_id}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    Attempt #{attempt.attempt_number ?? attemptNumbers[attempt.id] ?? '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span
                      className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                        attempt.status === 'graded'
                          ? 'bg-green-100 text-green-800'
                          : attempt.status === 'submitted'
                          ? 'bg-blue-100 text-blue-800'
                          : attempt.status === 'in_progress'
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}
                    >
                      {attempt.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {attempt.status === 'graded' || attempt.status === 'submitted' ? (
                      (() => {
                        const total = quizTotals[attempt.quiz_id];
                        const marksText = attempt.score != null
                          ? `${Number(attempt.score).toFixed(1)} / ${typeof total === 'number' ? Number(total).toFixed(1) : '-'}`
                          : '-';
                        const percentage =
                          attempt.score != null && typeof total === 'number' && total > 0
                            ? `${((Number(attempt.score) / Number(total)) * 100).toFixed(1)}%`
                            : '-';

                        return (
                          <div>
                            <div className="text-sm text-gray-900">{marksText}</div>
                            <div className="text-xs text-gray-500">{percentage}</div>
                          </div>
                        );
                      })()
                    ) : (
                      <span className="text-sm text-gray-500">—</span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {attempt.started_at ? format(new Date(attempt.started_at), 'MMM dd, yyyy HH:mm') : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
