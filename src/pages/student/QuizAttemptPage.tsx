import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { quizService } from '../../services/quiz.service';
import { attemptService } from '../../services/attempt.service';
import type { QuizWithDetails, QuizAttempt, Question, StudentAnswer } from '../../types';

export default function QuizAttemptPage() {
  const { quizId } = useParams<{ quizId: string }>();
  const { profile } = useAuth();
  const navigate = useNavigate();

  const [quiz, setQuiz] = useState<QuizWithDetails | null>(null);
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
  const [focusLossCount, setFocusLossCount] = useState(0);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const autoSaveInterval = useRef<NodeJS.Timeout | null>(null);
  const timerInterval = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    loadQuizData();
    setupFocusListeners();

    return () => {
      if (autoSaveInterval.current) clearInterval(autoSaveInterval.current);
      if (timerInterval.current) clearInterval(timerInterval.current);
      if (window.electronAPI) {
        window.electronAPI.removeWindowFocusListeners();
      }
    };
  }, [quizId, profile]);

  useEffect(() => {
    if (quiz && attempt) {
      startAutoSave();
      startTimer();
    }
  }, [quiz, attempt]);

  const loadQuizData = async () => {
    if (!quizId || !profile) return;

    try {
      const quizData = await quizService.getQuiz(quizId);
      if (!quizData) {
        alert('Quiz not found');
        navigate('/student/quizzes');
        return;
      }

      setQuiz(quizData);

      const existingAttempts = await attemptService.getAttemptsByStudent(
        profile.id,
        quizId
      );

      const inProgressAttempt = existingAttempts.find(
        (a) => a.status === 'in_progress'
      );

      if (!inProgressAttempt) {
        const newAttempt = await attemptService.createAttempt(quizId, profile.id);
        setAttempt(newAttempt);
      } else {
        setAttempt(inProgressAttempt);

        const savedData = await attemptService.getLatestAutosave(
          inProgressAttempt.id
        );
        if (savedData) {
          setAnswers(savedData.answers_data);
        }
      }

      if (quizData.questions) {
        const questionList = quizData.shuffle_questions
          ? shuffleArray([...quizData.questions])
          : [...quizData.questions].sort((a, b) => a.order_index - b.order_index);

        if (quizData.shuffle_answers) {
          questionList.forEach((q) => {
            if (q.answer_options) {
              q.answer_options = shuffleArray([...q.answer_options]);
            }
          });
        }

        setQuestions(questionList);
      }

      if (quizData.time_limit_minutes) {
        setTimeRemaining(quizData.time_limit_minutes * 60);
      }
    } catch (error) {
      console.error('Error loading quiz:', error);
      alert('Failed to load quiz');
      navigate('/student/quizzes');
    }
  };

  const setupFocusListeners = () => {
    if (window.electronAPI) {
      window.electronAPI.onWindowFocusLost(() => {
        handleFocusLoss();
      });

      window.electronAPI.onWindowFocusGained(() => {
        console.log('Window focus gained');
      });
    } else {
      window.addEventListener('blur', handleFocusLoss);
      return () => {
        window.removeEventListener('blur', handleFocusLoss);
      };
    }
  };

  const handleFocusLoss = async () => {
    if (!attempt) return;

    try {
      await attemptService.recordFocusLoss(attempt.id);
      setFocusLossCount((prev) => prev + 1);
      alert(
        'Warning: You have switched away from the quiz window. This has been recorded.'
      );
    } catch (error) {
      console.error('Error recording focus loss:', error);
    }
  };

  const startAutoSave = () => {
    if (autoSaveInterval.current) clearInterval(autoSaveInterval.current);

    autoSaveInterval.current = setInterval(() => {
      if (attempt) {
        attemptService.autosave(attempt.id, answers).catch((error) => {
          console.error('Autosave failed:', error);
        });
      }
    }, 10000);
  };

  const startTimer = () => {
    if (!quiz?.time_limit_minutes) return;
    if (timerInterval.current) clearInterval(timerInterval.current);

    timerInterval.current = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev === null || prev <= 0) {
          handleAutoSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const shuffleArray = <T,>(array: T[]): T[] => {
    const newArray = [...array];
    for (let i = newArray.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
    }
    return newArray;
  };

  const handleAnswerChange = async (questionId: string, answer: any) => {
    const newAnswers = { ...answers, [questionId]: answer };
    setAnswers(newAnswers);

    if (attempt) {
      try {
        await saveAnswerToDatabase(questionId, answer);
      } catch (error) {
        console.error('Error saving answer:', error);
      }
    }
  };

  const saveAnswerToDatabase = async (questionId: string, answer: any) => {
    if (!attempt) return;

    const question = questions.find((q) => q.id === questionId);
    if (!question) return;

    const answerData: Omit<StudentAnswer, 'id' | 'created_at' | 'updated_at'> = {
      attempt_id: attempt.id,
      question_id: questionId,
      answer_text: undefined,
      selected_option_ids: undefined,
      is_correct: undefined,
      points_awarded: 0,
    };

    if (question.question_type === 'mcq_single') {
      answerData.selected_option_ids = [answer];
    } else if (question.question_type === 'mcq_multiple') {
      answerData.selected_option_ids = answer;
    } else if (question.question_type === 'true_false') {
      answerData.selected_option_ids = [answer];
    } else {
      answerData.answer_text = answer;
    }

    await attemptService.saveAnswer(answerData);
  };

  const handleAutoSubmit = async () => {
    if (submitting) return;
    alert('Time is up! Submitting your quiz...');
    await handleSubmit(true);
  };

  const handleSubmit = async (auto = false) => {
    if (!attempt || !quiz || submitting) return;
    setSubmitting(true);

    try {
      const startTime = new Date(attempt.started_at).getTime();
      const endTime = Date.now();
      const timeTaken = Math.floor((endTime - startTime) / 1000);

      await attemptService.submitAttempt(attempt.id, timeTaken);

      await autoGradeAttempt(attempt.id);

      if (autoSaveInterval.current) clearInterval(autoSaveInterval.current);
      if (timerInterval.current) clearInterval(timerInterval.current);

      if (window.electronAPI) {
        await window.electronAPI.closeKiosk();
      }

      alert('Quiz submitted successfully!');
      navigate('/student/results');
    } catch (error) {
      console.error('Error submitting quiz:', error);
      alert('Failed to submit quiz. Please try again.');
      setSubmitting(false);
    }
  };

  const autoGradeAttempt = async (attemptId: string) => {
    try {
      const { data: studentAnswers } = await attemptService.getAttempt(attemptId);
      if (!studentAnswers?.student_answers) return;

      for (const answer of studentAnswers.student_answers) {
        const question = questions.find((q) => q.id === answer.question_id);
        if (!question) continue;

        if (
          question.question_type === 'mcq_single' ||
          question.question_type === 'mcq_multiple' ||
          question.question_type === 'true_false'
        ) {
          const correctOptionIds = question.answer_options
            ?.filter((opt) => opt.is_correct)
            .map((opt) => opt.id) || [];

          const selectedIds = answer.selected_option_ids || [];

          const isCorrect =
            correctOptionIds.length === selectedIds.length &&
            correctOptionIds.every((id) => selectedIds.includes(id));

          const pointsAwarded = isCorrect ? question.points : 0;

          await attemptService.gradeAnswer(answer.id, pointsAwarded);
        }
      }

      await attemptService.calculateAndUpdateScore(attemptId);
    } catch (error) {
      console.error('Error auto-grading:', error);
    }
  };

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleNext = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    }
  };

  const handlePrevious = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
    }
  };

  const handleQuestionJump = (index: number) => {
    if (quiz?.navigation_mode === 'free') {
      setCurrentQuestionIndex(index);
    }
  };

  if (!quiz || !questions.length || !attempt) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-900">
        <div className="text-white text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto mb-4"></div>
          <p>Loading quiz...</p>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentQuestionIndex];

  return (
    <div className="min-h-screen bg-gray-900 text-white kiosk-mode">
      <div className="bg-gray-800 border-b border-gray-700 px-6 py-4">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold">{quiz.title}</h1>
            <p className="text-sm text-gray-400">
              Question {currentQuestionIndex + 1} of {questions.length}
            </p>
          </div>
          <div className="flex items-center gap-6">
            {timeRemaining !== null && (
              <div
                className={`text-lg font-mono ${
                  timeRemaining < 300 ? 'text-red-400' : 'text-green-400'
                }`}
              >
                ⏱ {formatTime(timeRemaining)}
              </div>
            )}
            {focusLossCount > 0 && (
              <div className="text-yellow-400 text-sm">
                ⚠ Focus Loss: {focusLossCount}
              </div>
            )}
            <button
              onClick={() => setShowSubmitModal(true)}
              className="bg-blue-600 hover:bg-blue-700 px-6 py-2 rounded-md font-medium"
            >
              Submit Quiz
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-8">
        <div className="bg-gray-800 rounded-lg p-8 mb-6">
          <div className="flex justify-between items-start mb-6">
            <h2 className="text-2xl font-semibold">
              {currentQuestion.question_text}
            </h2>
            <span className="bg-blue-600 px-3 py-1 rounded-full text-sm">
              {currentQuestion.points} pts
            </span>
          </div>

          {currentQuestion.hint && (
            <div className="bg-blue-900 bg-opacity-30 border border-blue-700 rounded p-3 mb-4">
              <p className="text-sm text-blue-200">
                <strong>Hint:</strong> {currentQuestion.hint}
              </p>
            </div>
          )}

          <div className="space-y-3 mt-6">
            {currentQuestion.question_type === 'mcq_single' &&
              currentQuestion.answer_options?.map((option) => (
                <label
                  key={option.id}
                  className="flex items-center p-4 bg-gray-700 rounded-lg hover:bg-gray-600 cursor-pointer transition-colors"
                >
                  <input
                    type="radio"
                    name={currentQuestion.id}
                    value={option.id}
                    checked={answers[currentQuestion.id] === option.id}
                    onChange={(e) =>
                      handleAnswerChange(currentQuestion.id, e.target.value)
                    }
                    className="mr-3 w-4 h-4"
                  />
                  <span>{option.option_text}</span>
                </label>
              ))}

            {currentQuestion.question_type === 'mcq_multiple' &&
              currentQuestion.answer_options?.map((option) => (
                <label
                  key={option.id}
                  className="flex items-center p-4 bg-gray-700 rounded-lg hover:bg-gray-600 cursor-pointer transition-colors"
                >
                  <input
                    type="checkbox"
                    value={option.id}
                    checked={(answers[currentQuestion.id] || []).includes(
                      option.id
                    )}
                    onChange={(e) => {
                      const current = answers[currentQuestion.id] || [];
                      const updated = e.target.checked
                        ? [...current, option.id]
                        : current.filter((id: string) => id !== option.id);
                      handleAnswerChange(currentQuestion.id, updated);
                    }}
                    className="mr-3 w-4 h-4"
                  />
                  <span>{option.option_text}</span>
                </label>
              ))}

            {currentQuestion.question_type === 'true_false' &&
              currentQuestion.answer_options?.map((option) => (
                <label
                  key={option.id}
                  className="flex items-center p-4 bg-gray-700 rounded-lg hover:bg-gray-600 cursor-pointer transition-colors"
                >
                  <input
                    type="radio"
                    name={currentQuestion.id}
                    value={option.id}
                    checked={answers[currentQuestion.id] === option.id}
                    onChange={(e) =>
                      handleAnswerChange(currentQuestion.id, e.target.value)
                    }
                    className="mr-3 w-4 h-4"
                  />
                  <span>{option.option_text}</span>
                </label>
              ))}

            {currentQuestion.question_type === 'short_answer' && (
              <textarea
                value={answers[currentQuestion.id] || ''}
                onChange={(e) =>
                  handleAnswerChange(currentQuestion.id, e.target.value)
                }
                className="w-full p-4 bg-gray-700 rounded-lg resize-none focus:ring-2 focus:ring-blue-500 outline-none"
                rows={4}
                placeholder="Type your answer here..."
              />
            )}

            {currentQuestion.question_type === 'numerical' && (
              <input
                type="number"
                value={answers[currentQuestion.id] || ''}
                onChange={(e) =>
                  handleAnswerChange(currentQuestion.id, e.target.value)
                }
                className="w-full p-4 bg-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="Enter your numerical answer..."
              />
            )}
          </div>
        </div>

        <div className="flex justify-between items-center mb-6">
          <button
            onClick={handlePrevious}
            disabled={currentQuestionIndex === 0}
            className="bg-gray-700 hover:bg-gray-600 px-6 py-3 rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
          >
            ← Previous
          </button>
          <button
            onClick={handleNext}
            disabled={currentQuestionIndex === questions.length - 1}
            className="bg-gray-700 hover:bg-gray-600 px-6 py-3 rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Next →
          </button>
        </div>

        {quiz.navigation_mode === 'free' && (
          <div className="bg-gray-800 rounded-lg p-6">
            <h3 className="font-semibold mb-4">Question Navigator</h3>
            <div className="grid grid-cols-10 gap-2">
              {questions.map((q, idx) => (
                <button
                  key={q.id}
                  onClick={() => handleQuestionJump(idx)}
                  className={`aspect-square rounded-md text-sm font-medium ${
                    idx === currentQuestionIndex
                      ? 'bg-blue-600'
                      : answers[q.id]
                      ? 'bg-green-700'
                      : 'bg-gray-700 hover:bg-gray-600'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>
            <div className="flex gap-4 mt-4 text-xs">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-blue-600 rounded"></div>
                <span>Current</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-green-700 rounded"></div>
                <span>Answered</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-gray-700 rounded"></div>
                <span>Not Answered</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {showSubmitModal && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50">
          <div className="bg-gray-800 rounded-lg p-8 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold mb-4">Submit Quiz?</h3>
            <p className="text-gray-300 mb-6">
              Are you sure you want to submit your quiz? You cannot change your
              answers after submission.
            </p>
            <div className="bg-gray-700 rounded p-4 mb-6">
              <div className="flex justify-between text-sm mb-2">
                <span>Total Questions:</span>
                <span className="font-medium">{questions.length}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Answered:</span>
                <span className="font-medium text-green-400">
                  {Object.keys(answers).length}
                </span>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowSubmitModal(false)}
                className="flex-1 px-4 py-2 bg-gray-700 rounded-md hover:bg-gray-600"
              >
                Cancel
              </button>
              <button
                onClick={() => handleSubmit(false)}
                disabled={submitting}
                className="flex-1 px-4 py-2 bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Quiz'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
