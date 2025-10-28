import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { courseService } from '../../services/course.service';
import { quizService } from '../../services/quiz.service';
import { attemptService } from '../../services/attempt.service';
import { format } from 'date-fns';
import type { Course, Quiz, QuizAttempt, StudentAnswer } from '../../types';
import Papa from 'papaparse';

export default function GradingPage() {
  const { profile } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedQuiz, setSelectedQuiz] = useState('');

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
      'Student ID': attempt.student_id,
      'Attempt Number': attempt.attempt_number,
      'Started At': format(new Date(attempt.started_at), 'yyyy-MM-dd HH:mm:ss'),
      'Submitted At': attempt.submitted_at ? format(new Date(attempt.submitted_at), 'yyyy-MM-dd HH:mm:ss') : 'N/A',
      'Status': attempt.status,
      'Score': attempt.score || 0,
      'Max Score': attempt.max_score || 0,
      'Percentage': attempt.percentage?.toFixed(2) || 0,
      'Time Taken (mins)': attempt.time_taken_seconds ? Math.round(attempt.time_taken_seconds / 60) : 'N/A',
      'Focus Loss Count': attempt.focus_loss_count,
      'Is Late': attempt.is_late ? 'Yes' : 'No',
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
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Student ID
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
                  Percentage
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Time Taken
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Focus Loss
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {attempts.map((attempt) => (
                <tr key={attempt.id}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {attempt.student_id.substring(0, 8)}...
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {attempt.attempt_number}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                      attempt.status === 'graded' ? 'bg-green-100 text-green-800' :
                      attempt.status === 'submitted' ? 'bg-blue-100 text-blue-800' :
                      attempt.status === 'in_progress' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                      {attempt.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {attempt.score?.toFixed(1) || 0} / {attempt.max_score?.toFixed(1) || 0}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {attempt.percentage?.toFixed(1) || 0}%
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {attempt.time_taken_seconds ? Math.round(attempt.time_taken_seconds / 60) : 'N/A'} mins
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {attempt.focus_loss_count}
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
