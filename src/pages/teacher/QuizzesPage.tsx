import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { courseService } from '../../services/course.service';
import { quizService } from '../../services/quiz.service';
import type { Course, Quiz, Question, AnswerOption } from '../../types';

export default function QuizzesPage() {
  const { profile } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string>('');
  const [showQuizModal, setShowQuizModal] = useState(false);
  const [showQuestionModal, setShowQuestionModal] = useState(false);
  const [selectedQuiz, setSelectedQuiz] = useState<string>('');
  const [questions, setQuestions] = useState<Question[]>([]);
  
  const [quizForm, setQuizForm] = useState({
    title: '',
    description: '',
    instructions: '',
    time_limit_minutes: 60,
    shuffle_questions: false,
    shuffle_answers: false,
    max_attempts: 1,
    show_feedback: true,
    show_correct_answers: false,
    show_results_immediately: true,
    navigation_mode: 'free' as 'free' | 'linear',
    negative_marking: false,
  });

  const [questionForm, setQuestionForm] = useState({
    question_type: 'mcq_single' as any,
    question_text: '',
    points: 1,
    hint: '',
    explanation: '',
    options: ['', '', '', ''],
    correct_options: [0],
  });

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
      loadQuestions();
    }
  }, [selectedQuiz]);

  const loadCourses = async () => {
    if (!profile) return;
    try {
      const data = await courseService.getCoursesByTeacher(profile.id);
      setCourses(data);
      if (data.length > 0 && !selectedCourse) {
        setSelectedCourse(data[0].id);
      }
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

  const loadQuestions = async () => {
    if (!selectedQuiz) return;
    try {
      const data = await quizService.getQuestions(selectedQuiz);
      setQuestions(data);
    } catch (error) {
      console.error('Error loading questions:', error);
    }
  };

  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse) return;

    try {
      await quizService.createQuiz({
        ...quizForm,
        course_id: selectedCourse,
        is_published: false,
      });
      setShowQuizModal(false);
      loadQuizzes();
    } catch (error) {
      console.error('Error creating quiz:', error);
      alert('Error creating quiz');
    }
  };

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedQuiz) return;

    try {
      const question = await quizService.createQuestion({
        quiz_id: selectedQuiz,
        question_type: questionForm.question_type,
        question_text: questionForm.question_text,
        points: questionForm.points,
        order_index: questions.length,
        hint: questionForm.hint,
        explanation: questionForm.explanation,
      });

      if (['mcq_single', 'mcq_multiple', 'true_false'].includes(questionForm.question_type)) {
        const optionsToCreate = questionForm.question_type === 'true_false' 
          ? ['True', 'False']
          : questionForm.options.filter(o => o.trim());

        for (let i = 0; i < optionsToCreate.length; i++) {
          await quizService.createAnswerOption({
            question_id: question.id,
            option_text: optionsToCreate[i],
            is_correct: questionForm.correct_options.includes(i),
            order_index: i,
          });
        }
      }

      setShowQuestionModal(false);
      setQuestionForm({
        question_type: 'mcq_single',
        question_text: '',
        points: 1,
        hint: '',
        explanation: '',
        options: ['', '', '', ''],
        correct_options: [0],
      });
      loadQuestions();
    } catch (error) {
      console.error('Error creating question:', error);
      alert('Error creating question');
    }
  };

  const togglePublish = async (quizId: string, currentStatus: boolean) => {
    try {
      await quizService.updateQuiz(quizId, { is_published: !currentStatus });
      loadQuizzes();
    } catch (error) {
      console.error('Error updating quiz:', error);
      alert('Error updating quiz');
    }
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Quiz Management</h2>
        <button
          onClick={() => setShowQuizModal(true)}
          disabled={!selectedCourse}
          className="bg-primary-600 text-white px-4 py-2 rounded-md hover:bg-primary-700 disabled:opacity-50"
        >
          Create Quiz
        </button>
      </div>

      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Select Course
        </label>
        <select
          value={selectedCourse}
          onChange={(e) => setSelectedCourse(e.target.value)}
          className="w-full md:w-64 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option value="">-- Select Course --</option>
          {courses.map((course) => (
            <option key={course.id} value={course.id}>
              {course.title}
            </option>
          ))}
        </select>
      </div>

      {quizzes.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg shadow">
          <p className="text-gray-500">No quizzes yet. Create your first quiz!</p>
        </div>
      ) : (
        <div className="space-y-4">
          {quizzes.map((quiz) => (
            <div key={quiz.id} className="bg-white rounded-lg shadow p-6">
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-gray-900">{quiz.title}</h3>
                  <p className="text-gray-600 text-sm mt-1">{quiz.description}</p>
                  <div className="flex gap-4 mt-3 text-sm text-gray-500">
                    <span>Time: {quiz.time_limit_minutes || 'No'} mins</span>
                    <span>Max Attempts: {quiz.max_attempts}</span>
                    <span>Navigation: {quiz.navigation_mode}</span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setSelectedQuiz(quiz.id)}
                    className="px-3 py-1 bg-blue-100 text-blue-700 rounded-md hover:bg-blue-200 text-sm"
                  >
                    View Questions
                  </button>
                  <button
                    onClick={() => togglePublish(quiz.id, quiz.is_published)}
                    className={`px-3 py-1 rounded-md text-sm ${
                      quiz.is_published
                        ? 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200'
                        : 'bg-green-100 text-green-700 hover:bg-green-200'
                    }`}
                  >
                    {quiz.is_published ? 'Unpublish' : 'Publish'}
                  </button>
                </div>
              </div>

              {selectedQuiz === quiz.id && (
                <div className="mt-6 pt-6 border-t">
                  <div className="flex justify-between items-center mb-4">
                    <h4 className="font-semibold">Questions ({questions.length})</h4>
                    <button
                      onClick={() => setShowQuestionModal(true)}
                      className="px-3 py-1 bg-primary-600 text-white rounded-md hover:bg-primary-700 text-sm"
                    >
                      Add Question
                    </button>
                  </div>
                  
                  {questions.length === 0 ? (
                    <p className="text-gray-500 text-sm">No questions added yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {questions.map((q, idx) => (
                        <div key={q.id} className="bg-gray-50 p-4 rounded-md">
                          <div className="flex justify-between">
                            <span className="font-medium">Q{idx + 1}. {q.question_text}</span>
                            <span className="text-sm text-gray-600">{q.points} pts</span>
                          </div>
                          <p className="text-xs text-gray-500 mt-1">Type: {q.question_type}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showQuizModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 overflow-y-auto">
          <div className="bg-white rounded-lg p-8 max-w-2xl w-full mx-4 my-8">
            <h3 className="text-xl font-bold mb-4">Create New Quiz</h3>
            <form onSubmit={handleCreateQuiz} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
                  <input
                    type="text"
                    value={quizForm.title}
                    onChange={(e) => setQuizForm({ ...quizForm, title: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    required
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea
                    value={quizForm.description}
                    onChange={(e) => setQuizForm({ ...quizForm, description: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    rows={2}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Time Limit (mins)</label>
                  <input
                    type="number"
                    value={quizForm.time_limit_minutes}
                    onChange={(e) => setQuizForm({ ...quizForm, time_limit_minutes: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Max Attempts</label>
                  <input
                    type="number"
                    value={quizForm.max_attempts}
                    onChange={(e) => setQuizForm({ ...quizForm, max_attempts: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    min="1"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Navigation</label>
                  <select
                    value={quizForm.navigation_mode}
                    onChange={(e) => setQuizForm({ ...quizForm, navigation_mode: e.target.value as any })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  >
                    <option value="free">Free (Jump to any question)</option>
                    <option value="linear">Linear (Sequential only)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={quizForm.shuffle_questions}
                    onChange={(e) => setQuizForm({ ...quizForm, shuffle_questions: e.target.checked })}
                    className="mr-2"
                  />
                  <span className="text-sm">Shuffle Questions</span>
                </label>
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={quizForm.shuffle_answers}
                    onChange={(e) => setQuizForm({ ...quizForm, shuffle_answers: e.target.checked })}
                    className="mr-2"
                  />
                  <span className="text-sm">Shuffle Answers</span>
                </label>
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={quizForm.show_feedback}
                    onChange={(e) => setQuizForm({ ...quizForm, show_feedback: e.target.checked })}
                    className="mr-2"
                  />
                  <span className="text-sm">Show Feedback</span>
                </label>
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={quizForm.show_correct_answers}
                    onChange={(e) => setQuizForm({ ...quizForm, show_correct_answers: e.target.checked })}
                    className="mr-2"
                  />
                  <span className="text-sm">Show Correct Answers</span>
                </label>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setShowQuizModal(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
                >
                  Create Quiz
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showQuestionModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 overflow-y-auto">
          <div className="bg-white rounded-lg p-8 max-w-2xl w-full mx-4 my-8">
            <h3 className="text-xl font-bold mb-4">Add Question</h3>
            <form onSubmit={handleCreateQuestion} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Question Type</label>
                <select
                  value={questionForm.question_type}
                  onChange={(e) => setQuestionForm({ ...questionForm, question_type: e.target.value as any })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                >
                  <option value="mcq_single">Multiple Choice (Single Answer)</option>
                  <option value="mcq_multiple">Multiple Choice (Multiple Answers)</option>
                  <option value="true_false">True/False</option>
                  <option value="short_answer">Short Answer</option>
                  <option value="numerical">Numerical</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Question Text</label>
                <textarea
                  value={questionForm.question_text}
                  onChange={(e) => setQuestionForm({ ...questionForm, question_text: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  rows={3}
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Points</label>
                <input
                  type="number"
                  value={questionForm.points}
                  onChange={(e) => setQuestionForm({ ...questionForm, points: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  min="0"
                  step="0.5"
                />
              </div>

              {['mcq_single', 'mcq_multiple'].includes(questionForm.question_type) && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Answer Options</label>
                  {questionForm.options.map((option, idx) => (
                    <div key={idx} className="flex gap-2 mb-2">
                      <input
                        type="checkbox"
                        checked={questionForm.correct_options.includes(idx)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setQuestionForm({
                              ...questionForm,
                              correct_options: questionForm.question_type === 'mcq_single' 
                                ? [idx]
                                : [...questionForm.correct_options, idx]
                            });
                          } else {
                            setQuestionForm({
                              ...questionForm,
                              correct_options: questionForm.correct_options.filter(i => i !== idx)
                            });
                          }
                        }}
                        className="mt-3"
                      />
                      <input
                        type="text"
                        value={option}
                        onChange={(e) => {
                          const newOptions = [...questionForm.options];
                          newOptions[idx] = e.target.value;
                          setQuestionForm({ ...questionForm, options: newOptions });
                        }}
                        placeholder={`Option ${idx + 1}`}
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-md"
                      />
                    </div>
                  ))}
                </div>
              )}

              {questionForm.question_type === 'true_false' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Correct Answer</label>
                  <select
                    value={questionForm.correct_options[0] || 0}
                    onChange={(e) => setQuestionForm({ ...questionForm, correct_options: [Number(e.target.value)] })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  >
                    <option value={0}>True</option>
                    <option value={1}>False</option>
                  </select>
                </div>
              )}

              <div className="flex gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setShowQuestionModal(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
                >
                  Add Question
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
