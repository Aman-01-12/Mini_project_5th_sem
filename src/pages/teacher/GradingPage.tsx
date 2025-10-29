import { useEffect, useState } from 'react';
import { attemptService } from '../../services/attempt.service';
import { authService } from '../../services/auth.service';
import { quizService } from '../../services/quiz.service';
import { useAuth } from '../../contexts/AuthContext';
import { courseService } from '../../services/course.service';
import { format } from 'date-fns';
import type { Course, Quiz, QuizAttempt } from '../../types';
import Papa from 'papaparse';

export default function GradingPage() {
  const { profile } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedQuiz, setSelectedQuiz] = useState('');
  const [studentNames, setStudentNames] = useState<Record<string, string>>({});
  const [studentRolls, setStudentRolls] = useState<Record<string, string>>({});
  const [attemptNumbers, setAttemptNumbers] = useState<Record<string, number>>({});
  const [quizTotals, setQuizTotals] = useState<Record<string, number | null>>({});
  const [quizNames, setQuizNames] = useState<Record<string, string>>({});

  useEffect(() => {
    loadCourses();
  }, [profile]);

  useEffect(() => {
    if (selectedCourse) {
      loadQuizzes();
    }
  }, [selectedCourse]);

  useEffect(() => {
    if (selectedQuiz) {
      loadAttempts();
    }
  }, [selectedQuiz]);

  useEffect(() => {
    const loadStudentInfo = async () => {
      try {
        const ids = Array.from(new Set(attempts.map((a: any) => a.student_id).filter(Boolean)));
        const namesMap: Record<string, string> = {};
        const rollsMap: Record<string, string> = {};

        await Promise.all(
              ids.map(async (id) => {
            try {
              const p = await authService.getProfile(id);
              namesMap[id] = p?.full_name || p?.email || id;
              // use roll_num field from profile if available; fallback to '-' 
              rollsMap[id] = (p as any)?.roll_num || '-';
            } catch {
              namesMap[id] = id;
              rollsMap[id] = '-';
            }
          })
        );

        setStudentNames(namesMap);
        setStudentRolls(rollsMap);
      } catch (e) {
        console.error('Failed to load student info', e);
      }
    };

    if (attempts && attempts.length) loadStudentInfo();
  }, [attempts]);

  const loadCourses = async () => {
    if (!profile) return;
    try {
      const data = await courseService.getCoursesByTeacher(profile.id);
      setCourses(data);
    } catch (error) {
      console.error('Error loading courses:', error);
    }
  };

  const loadQuizzes = async () => {
    if (!selectedCourse) return;
    try {
      const data = await quizService.getQuizzesByCourse(selectedCourse);
      setQuizzes(data);
    } catch (error) {
      console.error('Error loading quizzes:', error);
    }
  };

  const loadAttempts = async () => {
    if (!selectedQuiz) return;
    try {
      const data = await attemptService.getAttemptsByQuiz(selectedQuiz);
      setAttempts(data);
    } catch (error) {
      console.error('Error loading attempts:', error);
    }
  };

  const exportToCSV = () => {
    const csvData = attempts.map(attempt => ({
      'Student Name': studentNames[attempt.student_id] || attempt.student_id,
      'Student Roll Number': studentRolls[attempt.student_id] || '-',
      'Quiz': quizNames[attempt.quiz_id] || attempt.quiz_title || attempt.quiz_id,
      'Score': attempt.score ?? '-',
    }));

    const csv = Papa.unparse(csvData);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quiz-results-${selectedQuiz}-${Date.now()}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  // compute attempt numbers per student+quiz when attempts change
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
        // prefer explicit attempt_number when present but still populate map
        numbers[attemptItem.id] = attemptItem.attempt_number || idx + 1;
      });
    });

    setAttemptNumbers(numbers);
  }, [attempts]);

  // load quiz total marks for percentage calculation
  useEffect(() => {
    const loadQuizTotals = async () => {
      try {
        const ids = Array.from(new Set((attempts || []).map((a: any) => a.quiz_id).filter(Boolean)));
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

  useEffect(() => {
    const loadQuizNames = async () => {
      try {
        const ids = Array.from(new Set((attempts || []).map((a: any) => a.quiz_id).filter(Boolean)));
        if (!ids.length) return;

        const map: Record<string, string> = {};
        await Promise.all(
          ids.map(async (id) => {
            try {
              const q = await quizService.getQuiz(id);
              map[id] = q?.title || q?.name || q?.quiz_title || 'Unknown Quiz';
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

    loadQuizNames();
  }, [attempts]);

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Grading & Results</h2>
        <button
          onClick={exportToCSV}
          disabled={attempts.length === 0}
          className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 disabled:opacity-50"
        >
          Export to CSV
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Select Course
          </label>
          <select
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md"
          >
            <option value="">-- Select Course --</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Select Quiz
          </label>
          <select
            value={selectedQuiz}
            onChange={(e) => setSelectedQuiz(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md"
            disabled={!selectedCourse}
          >
            <option value="">-- Select Quiz --</option>
            {quizzes.map((quiz) => (
              <option key={quiz.id} value={quiz.id}>
                {quiz.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {attempts.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg shadow">
          <p className="text-gray-500">
            {selectedQuiz ? 'No attempts yet for this quiz.' : 'Select a quiz to view attempts.'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/12">
                  Attempt #
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/4">
                  Student Name
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/6">
                  Student Roll Number
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/6">
                  Quiz
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/12">
                  Marks
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/12">
                  Percentage
                </th>
                <th className="px-6 py-3"></th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {attempts?.map((attempt: any) => {
                const total = quizTotals[attempt.quiz_id];
                const marksText = attempt.score != null ? `${attempt.score} / ${total ?? '-'}` : '-';
                const percentage =
                  attempt.score != null && typeof total === 'number' && total > 0
                    ? `${((attempt.score / total) * 100).toFixed(1)}%`
                    : '-';

                return (
                  <tr key={attempt.id}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                      {attempt.attempt_number ?? attemptNumbers[attempt.id] ?? '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {studentNames[attempt.student_id] || attempt.student_id}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                      {studentRolls[attempt.student_id] || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                      {quizNames[attempt.quiz_id] || attempt.quiz_title || attempt.quiz_id}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                      {marksText}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                      {percentage}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                      {/* existing action buttons */}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
