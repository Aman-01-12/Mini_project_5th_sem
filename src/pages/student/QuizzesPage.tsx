import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { courseService } from '../../services/course.service';
import { quizService } from '../../services/quiz.service';
import { attemptService } from '../../services/attempt.service';
import { format } from 'date-fns';
import type { Course, Quiz } from '../../types';

export default function QuizzesPage() {
  const { profile } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [selectedQuiz, setSelectedQuiz] = useState<Quiz | null>(null);
  const [showConsentModal, setShowConsentModal] = useState(false);

  useEffect(() => {
    loadData();
  }, [profile]);

  const loadData = async () => {
    if (!profile) return;
    try {
      const coursesData = await courseService.getCoursesByStudent(profile.id);
      setCourses(coursesData);

      const allQuizzes: Quiz[] = [];
      for (const course of coursesData) {
        const courseQuizzes = await quizService.getQuizzesByCourse(course.id);
        allQuizzes.push(...courseQuizzes.filter(q => q.is_published));
      }
      setQuizzes(allQuizzes);
    } catch (error) {
      console.error('Error loading data:', error);
    }
  };

  const handleStartQuiz = async (quiz: Quiz) => {
    setSelectedQuiz(quiz);
    setShowConsentModal(true);
  };

  const handleConfirmStart = async () => {
    if (!selectedQuiz || !profile) return;

    try {
      const existingAttempts = await attemptService.getAttemptsByStudent(
        profile.id,
        selectedQuiz.id
      );

      const completedAttempts = existingAttempts.filter(
        a => a.status === 'submitted' || a.status === 'graded'
      );

      if (completedAttempts.length >= selectedQuiz.max_attempts) {
        alert('You have reached the maximum number of attempts for this quiz.');
        setShowConsentModal(false);
        return;
      }

      const attempt = await attemptService.createAttempt(selectedQuiz.id, profile.id);

      if (window.electronAPI) {
        await window.electronAPI.startQuizKiosk({ quizId: selectedQuiz.id });
      } else {
        window.location.hash = `/quiz/${selectedQuiz.id}/attempt`;
      }

      setShowConsentModal(false);
    } catch (error) {
      console.error('Error starting quiz:', error);
      alert('Failed to start quiz. Please try again.');
    }
  };

  const getQuizStatus = (quiz: Quiz) => {
    const now = new Date();
    if (quiz.start_time && new Date(quiz.start_time) > now) {
      return { label: 'Upcoming', color: 'bg-blue-100 text-blue-800' };
    }
    if (quiz.end_time && new Date(quiz.end_time) < now) {
      return { label: 'Closed', color: 'bg-gray-100 text-gray-800' };
    }
    return { label: 'Available', color: 'bg-green-100 text-green-800' };
  };

  const isQuizAvailable = (quiz: Quiz) => {
    const now = new Date();
    if (quiz.start_time && new Date(quiz.start_time) > now) return false;
    if (quiz.end_time && new Date(quiz.end_time) < now) return false;
    return true;
  };

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-6">Available Quizzes</h2>

      {quizzes.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg shadow">
          <p className="text-gray-500">No quizzes available yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {quizzes.map((quiz) => {
            const status = getQuizStatus(quiz);
            const available = isQuizAvailable(quiz);

            return (
              <div
                key={quiz.id}
                className="bg-white rounded-lg shadow p-6 hover:shadow-lg transition-shadow"
              >
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-lg font-semibold text-gray-900">
                        {quiz.title}
                      </h3>
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${status.color}`}
                      >
                        {status.label}
                      </span>
                    </div>
                    <p className="text-gray-600 text-sm mb-3">{quiz.description}</p>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm text-gray-600">
                      <div>
                        <span className="font-medium">Duration:</span>{' '}
                        {quiz.time_limit_minutes || 'No'} mins
                      </div>
                      <div>
                        <span className="font-medium">Attempts:</span>{' '}
                        {quiz.max_attempts}
                      </div>
                      <div>
                        <span className="font-medium">Navigation:</span>{' '}
                        {quiz.navigation_mode === 'free' ? 'Free' : 'Linear'}
                      </div>
                      {quiz.start_time && (
                        <div>
                          <span className="font-medium">Start:</span>{' '}
                          {format(new Date(quiz.start_time), 'MMM dd, HH:mm')}
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => handleStartQuiz(quiz)}
                    disabled={!available}
                    className="ml-4 px-6 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Start Quiz
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showConsentModal && selectedQuiz && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-8 max-w-2xl w-full mx-4">
            <h3 className="text-2xl font-bold mb-4">Quiz Instructions</h3>
            <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-md mb-4">
              <h4 className="font-semibold text-yellow-900 mb-2">
                Important Guidelines:
              </h4>
              <ul className="list-disc list-inside text-sm text-yellow-800 space-y-1">
                <li>The quiz will open in a secure, fullscreen window</li>
                <li>You cannot exit the quiz window until you submit</li>
                <li>
                  Screenshots and screen recording are blocked for security
                </li>
                <li>Switching windows will be tracked and may affect your grade</li>
                <li>Copy, paste, and printing are disabled</li>
                <li>Your answers are auto-saved every 10 seconds</li>
              </ul>
            </div>

            {selectedQuiz.instructions && (
              <div className="mb-4">
                <h4 className="font-semibold mb-2">Quiz Instructions:</h4>
                <p className="text-sm text-gray-700 whitespace-pre-wrap">
                  {selectedQuiz.instructions}
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 text-sm mb-6">
              <div className="bg-gray-50 p-3 rounded">
                <span className="font-medium">Time Limit:</span>{' '}
                {selectedQuiz.time_limit_minutes || 'No'} minutes
              </div>
              <div className="bg-gray-50 p-3 rounded">
                <span className="font-medium">Max Attempts:</span>{' '}
                {selectedQuiz.max_attempts}
              </div>
              <div className="bg-gray-50 p-3 rounded">
                <span className="font-medium">Navigation:</span>{' '}
                {selectedQuiz.navigation_mode === 'free'
                  ? 'Free (can jump between questions)'
                  : 'Linear (sequential only)'}
              </div>
              <div className="bg-gray-50 p-3 rounded">
                <span className="font-medium">Show Results:</span>{' '}
                {selectedQuiz.show_results_immediately ? 'Immediately' : 'Later'}
              </div>
            </div>

            <div className="flex items-center mb-6">
              <input type="checkbox" id="agree" className="mr-2" required />
              <label htmlFor="agree" className="text-sm text-gray-700">
                I understand and agree to follow all quiz rules and guidelines
              </label>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowConsentModal(false);
                  setSelectedQuiz(null);
                }}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmStart}
                className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
              >
                Start Quiz Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
