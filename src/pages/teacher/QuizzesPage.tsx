import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { courseService } from '../../services/course.service';
import { quizService } from '../../services/quiz.service';
import { generateQuizSummary, getLatestSummaryForQuiz } from '../../services/summary.service';
import type { Course, Quiz, Question } from '../../types';

export default function QuizzesPage() {
  const { profile } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string>('');
  const [showQuizModal, setShowQuizModal] = useState(false);
  const [showQuestionModal, setShowQuestionModal] = useState(false);
  const [selectedQuiz, setSelectedQuiz] = useState<string>('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [loadingQuizzes, setLoadingQuizzes] = useState(false);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  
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
  const [editQuizId, setEditQuizId] = useState<string | null>(null);

  const [questionForm, setQuestionForm] = useState({
    question_type: 'mcq_single' as any,
    question_text: '',
    points: 1,
    hint: '',
    explanation: '',
    options: ['', '', '', ''],
    correct_options: [0],
  });
  const [editQuestionId, setEditQuestionId] = useState<string | null>(null);
  const [isSavingQuestion, setIsSavingQuestion] = useState(false);
  const [isUploadingCsv, setIsUploadingCsv] = useState(false);
  const [uploadResults, setUploadResults] = useState<{ success: number; failed: number; errors: string[] } | null>(null);
  const [csvPreviewRows, setCsvPreviewRows] = useState<Array<any>>([]);
  const [showCsvPreview, setShowCsvPreview] = useState(false);
  const [summaryModalOpen, setSummaryModalOpen] = useState(false);
  const [latestSummary, setLatestSummary] = useState<any | null>(null);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);

  useEffect(() => {
    loadCourses();
  }, [profile]);

  // Prevent background body scroll when the summary modal is open
  useEffect(() => {
    if (summaryModalOpen) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = prev; };
    }
    return;
  }, [summaryModalOpen]);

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
    setLoadingCourses(true);
    try {
      const data = await courseService.getCoursesByTeacher(profile.id);
      setCourses(data);
      if (data.length > 0 && !selectedCourse) {
        setSelectedCourse(data[0].id);
      }
    } catch (error) {
      console.error('Error loading courses:', error);
    } finally {
      setLoadingCourses(false);
    }
  };

  const loadQuizzes = async () => {
    if (!selectedCourse) return;
    setLoadingQuizzes(true);
    setQuizzes([]);
    setSelectedQuiz('');
    setQuestions([]);
    try {
      const data = await quizService.getQuizzesByCourse(selectedCourse);
      setQuizzes(data);
    } catch (error) {
      console.error('Error loading quizzes:', error);
    } finally {
      setLoadingQuizzes(false);
    }
  };

  const loadQuestions = async () => {
    if (!selectedQuiz) return;
    setLoadingQuestions(true);
    try {
      const data = await quizService.getQuestions(selectedQuiz);
      setQuestions(data);
    } catch (error) {
      console.error('Error loading questions:', error);
    } finally {
      setLoadingQuestions(false);
    }
  };

  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse) return;

    try {
      if (!editQuizId) {
        await quizService.createQuiz({
          ...quizForm,
          course_id: selectedCourse,
          is_published: false,
        });
      } else {
        await quizService.updateQuiz(editQuizId, { ...quizForm });
      }
      setShowQuizModal(false);
      setEditQuizId(null);
      loadQuizzes();
    } catch (error) {
      console.error('Error creating quiz:', error);
      alert('Error creating quiz');
    }
  };

  const handleEditQuiz = (q: Quiz) => {
    setEditQuizId(q.id);
    setQuizForm((prev) => ({
      ...prev,
      title: (q as any).title || '',
      description: (q as any).description || '',
      instructions: (q as any).instructions || prev.instructions,
      time_limit_minutes: (q as any).time_limit_minutes || prev.time_limit_minutes,
      shuffle_questions: !!(q as any).shuffle_questions,
      shuffle_answers: !!(q as any).shuffle_answers,
      max_attempts: (q as any).max_attempts || prev.max_attempts,
      show_feedback: !!(q as any).show_feedback,
      show_correct_answers: !!(q as any).show_correct_answers,
      show_results_immediately: !!(q as any).show_results_immediately,
      navigation_mode: (q as any).navigation_mode || prev.navigation_mode,
      negative_marking: !!(q as any).negative_marking,
    }));
    setShowQuizModal(true);
  };

  const togglePublishQuiz = async () => {
    if (!selectedQuiz) return alert('Select a quiz first');
    try {
      const q = quizzes.find(x => x.id === selectedQuiz) as any;
      if (!q) return alert('Quiz not found');
      const newVal = !q.is_published;
      // Prevent publishing a quiz with zero questions
      if (newVal === true) {
        const qs = await quizService.getQuestions(selectedQuiz);
        if (!Array.isArray(qs) || qs.length === 0) {
          return alert('Cannot publish a quiz with no questions. Please add questions first.');
        }
      }
      await quizService.updateQuiz(selectedQuiz, { is_published: newVal });
      loadQuizzes();
    } catch (err) {
      console.error('Error toggling publish', err);
      alert('Error toggling publish');
    }
  };

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedQuiz) return;
    if (isSavingQuestion) return; // prevent double-submit

    setIsSavingQuestion(true);
    try {
      // Validation for question types that require options/correct choices
      const qType = questionForm.question_type;
      if (['mcq_single', 'mcq_multiple'].includes(qType)) {
        const providedOptions = questionForm.options.map((o) => (o || '').trim());
        const nonEmptyOptions = providedOptions.filter((o) => o.length > 0);
        const selectedCorrect = questionForm.correct_options.filter((i) => {
          return typeof i === 'number' && providedOptions[i] && providedOptions[i].trim().length > 0;
        });

        if (nonEmptyOptions.length < 2) {
          alert('Please provide at least two answer options for multiple choice questions.');
          return;
        }

        if (qType === 'mcq_single' && selectedCorrect.length !== 1) {
          alert('Please select exactly one correct option for single-choice questions.');
          return;
        }

        if (qType === 'mcq_multiple' && selectedCorrect.length < 1) {
          alert('Please select at least one correct option for multiple-choice questions.');
          return;
        }
      }

      if (!editQuestionId) {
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
            : questionForm.options.map((o) => (o || '').trim()).filter((o) => o.length > 0);

          for (let i = 0; i < optionsToCreate.length; i++) {
            const originalIndex = questionForm.options.findIndex(orig => (orig || '').trim() === optionsToCreate[i]);
            await quizService.createAnswerOption({
              question_id: question.id,
              option_text: optionsToCreate[i],
              is_correct: questionForm.correct_options.includes(originalIndex),
              order_index: i,
            });
          }
        }
      } else {
        // update existing question and replace options
        const opts = [] as any[];
        if (['mcq_single', 'mcq_multiple'].includes(questionForm.question_type)) {
          questionForm.options.forEach((optText, i) => {
            if (optText && optText.trim()) {
              opts.push({ option_text: optText.trim(), is_correct: questionForm.correct_options.includes(i) });
            }
          });
          // final safety: ensure at least two options and at least one correct
          if (opts.length < 2) {
            alert('Please provide at least two non-empty answer options.');
            return;
          }
          if (questionForm.question_type === 'mcq_single' && opts.filter(o=>o.is_correct).length !== 1) {
            alert('Please mark exactly one correct option for single-choice questions.');
            return;
          }
          if (questionForm.question_type === 'mcq_multiple' && opts.filter(o=>o.is_correct).length < 1) {
            alert('Please mark at least one correct option for multiple-choice questions.');
            return;
          }
        } else if (questionForm.question_type === 'true_false') {
          opts.push({ option_text: 'True', is_correct: questionForm.correct_options[0] === 0 });
          opts.push({ option_text: 'False', is_correct: questionForm.correct_options[0] === 1 });
        }

        await quizService.updateQuestion(editQuestionId, {
          question_type: questionForm.question_type,
          question_text: questionForm.question_text,
          points: questionForm.points,
          hint: questionForm.hint,
          explanation: questionForm.explanation,
        }, opts);
      }

      setShowQuestionModal(false);
      setEditQuestionId(null);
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
    } finally {
      setIsSavingQuestion(false);
    }
  };

  const handleEditQuestion = (q: Question) => {
    setEditQuestionId(q.id);
    setShowQuestionModal(true);
    setQuestionForm((prev) => ({
      ...prev,
      question_type: q.question_type,
      question_text: q.question_text,
      points: q.points || 1,
      hint: q.hint || '',
      explanation: q.explanation || '',
      options: (q.answer_options || []).map((o) => o.option_text).concat(['', '', '', '']).slice(0, 4),
      correct_options: (q.answer_options || []).map((o, i) => o.is_correct ? i : -1).filter(i => i >= 0),
    }));
  };

  const handleDeleteQuestion = async (questionId: string) => {
    if (!confirm('Delete this question? This cannot be undone.')) return;
    try {
      await quizService.deleteQuestion(questionId);
      loadQuestions();
    } catch (err) {
      console.error('Error deleting question', err);
      alert('Error deleting question');
    }
  };

  // Simple CSV parser that handles quoted fields
  const parseCSV = (text: string) => {
    const lines = text.split(/\r?\n/).filter(Boolean);
    if (lines.length === 0) return [];
    const splitLine = (line: string) => {
      // split on commas not inside quotes
      const parts = line.split(/,(?=(?:[^\"]*\"[^\"]*\")*[^\"]*$)/);
      return parts.map(p => p.trim().replace(/^\"|\"$/g, ''));
    };
    const headers = splitLine(lines[0]).map(h => h.trim());
    const rows = lines.slice(1).map(line => {
      const values = splitLine(line);
      const obj: Record<string, string> = {};
      for (let i = 0; i < headers.length; i++) {
        obj[headers[i]] = values[i] ?? '';
      }
      return obj;
    });
    return rows;
  };

  // Parse fixed-format CSV: columns -> question, option1, option2, option3, option4, correct
  const parseFixedCSV = (text: string) => {
    const lines = text.split(/\r?\n/).filter(Boolean);
    if (lines.length === 0) return [];

    const splitLine = (line: string) => {
      const parts = line.split(/,(?=(?:[^"]*"[^"]*")*[^\"]*$)/);
      return parts.map(p => p.trim().replace(/^"|"$/g, ''));
    };

    // detect header row (contains 'question' and 'option')
    let start = 0;
    const first = splitLine(lines[0]).map(h => h.toLowerCase());
    if (first.some(h => h.includes('question')) && first.some(h => h.includes('option'))) {
      start = 1;
    }

    const rows: any[] = [];
    for (let i = start; i < lines.length; i++) {
      const cols = splitLine(lines[i]);
      // Expect at least 6 columns: question + 4 options + correct
      const question_text = (cols[0] || '').trim();
      const options = [] as string[];
      for (let j = 1; j <= 4; j++) {
        options.push((cols[j] || '').trim());
      }
      const correctRaw = (cols[5] || '').trim();

      // determine correct index: support '1'..'4', 'A'..'D', or option text match
      let correct_index = -1;
      if (/^[1-4]$/.test(correctRaw)) {
        correct_index = Number(correctRaw) - 1;
      } else if (/^[A-Da-d]$/.test(correctRaw)) {
        correct_index = correctRaw.toUpperCase().charCodeAt(0) - 65;
      } else if (correctRaw) {
        const idx = options.findIndex(o => o && o.toLowerCase() === correctRaw.toLowerCase());
        if (idx >= 0) correct_index = idx;
      }

      rows.push({
        row: i + 1,
        question_text,
        options,
        correct_index,
        include: true,
      });
    }

    return rows;
  };

  const handleCsvFile = async (file: File | null) => {
    if (!file) return;
    const text = await file.text();
    const rows = parseFixedCSV(text);
    if (!rows || rows.length === 0) {
      alert('CSV is empty or invalid for the fixed format.');
      return;
    }
    // set preview rows and show modal for user to review/edit before import
    setCsvPreviewRows(rows.map((r, idx) => ({ ...r, include: true, id: idx })));
    setShowCsvPreview(true);
  };

  const importCsvPreview = async () => {
    if (!selectedQuiz) return alert('Select a quiz first to import into.');
    setIsUploadingCsv(true);
    const errors: string[] = [];
    let success = 0;
    let failed = 0;
    try {
      for (const r of csvPreviewRows) {
        if (!r.include) continue;
        try {
          if (!r.question_text || !r.options || r.options.filter((o: string) => o && o.trim()).length < 2) {
            throw new Error(`Row ${r.row}: need at least two non-empty options`);
          }

          const question = await quizService.createQuestion({
            quiz_id: selectedQuiz,
            question_type: 'mcq_single',
            question_text: r.question_text,
            points: r.points || 1,
            order_index: questions.length + success,
            hint: r.hint || '',
            explanation: r.explanation || '',
          });

          const optsToCreate = r.options.filter((o: string) => o && o.trim());
          for (let i = 0; i < optsToCreate.length; i++) {
            await quizService.createAnswerOption({
              question_id: question.id,
              option_text: optsToCreate[i],
              is_correct: r.correct_index === i,
              order_index: i,
            });
          }

          success++;
        } catch (err: any) {
          failed++;
          errors.push(err && err.message ? err.message : String(err));
        }
      }

      setUploadResults({ success, failed, errors });
      setShowCsvPreview(false);
      loadQuestions();
    } catch (err: any) {
      console.error('Import preview failed', err);
      alert('Import failed: ' + (err && err.message ? err.message : String(err)));
    } finally {
      setIsUploadingCsv(false);
    }
  };

  const updatePreviewRow = (id: number, changes: Partial<any>) => {
    setCsvPreviewRows(prev => prev.map(r => r.id === id ? { ...r, ...changes } : r));
  };

  const togglePreviewInclude = (id: number) => {
    setCsvPreviewRows(prev => prev.map(r => r.id === id ? { ...r, include: !r.include } : r));
  };

    return (
      <div>
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <label className="text-sm">Course:</label>
            <select
              value={selectedCourse}
              onChange={(e) => setSelectedCourse(e.target.value)}
              disabled={loadingCourses}
              className="px-3 py-2 border border-gray-300 rounded-md">
              {loadingCourses ? (
                <option value="">Loading courses...</option>
              ) : (
                <>
                  <option value="">Select course</option>
                  {courses.map(c => (
                    <option key={c.id} value={c.id}>{(c as any).title ?? c.id}</option>
                  ))}
                </>
              )}
            </select>

            <label className="text-sm">Quiz:</label>
            <select
              value={selectedQuiz}
              onChange={(e) => setSelectedQuiz(e.target.value)}
              disabled={loadingQuizzes || !selectedCourse}
              className="px-3 py-2 border border-gray-300 rounded-md">
              {loadingQuizzes ? (
                <option value="">Loading quizzes...</option>
              ) : (
                <>
                  <option value="">Select quiz</option>
                  {quizzes.map(q => (
                    <option key={q.id} value={q.id}>{(q as any).title ?? q.id}</option>
                  ))}
                </>
              )}
            </select>
          </div>

          <div className="flex items-center gap-2">
            {selectedQuiz && (
              <>
                <button
                  onClick={() => {
                    const q = quizzes.find(x => x.id === selectedQuiz);
                    if (q) handleEditQuiz(q as Quiz);
                  }}
                  className="px-3 py-1 bg-yellow-500 text-white rounded-md hover:bg-yellow-600 text-sm"
                >
                  Edit Quiz
                </button>
                <button
                  onClick={togglePublishQuiz}
                  className="px-3 py-1 bg-green-600 text-white rounded-md hover:bg-green-700 text-sm"
                >
                  {quizzes.find(x => x.id === selectedQuiz)?.is_published ? 'Unpublish' : 'Publish'}
                </button>
                <button
                  onClick={async () => {
                    if (!selectedQuiz) return alert('Select a quiz first');
                    setLatestSummary(null);
                    setSummaryModalOpen(true);
                    setIsGeneratingSummary(true);
                    try {
                      // generate summary and show modal
                      await generateQuizSummary(selectedQuiz, profile?.id);
                      const fetched = await getLatestSummaryForQuiz(selectedQuiz);
                      setLatestSummary(fetched);
                    } catch (err) {
                      console.error('Failed to generate summary', err);
                      alert('Failed to generate summary: ' + (err as any).message);
                      setLatestSummary(null);
                    } finally {
                      setIsGeneratingSummary(false);
                    }
                  }}
                  className={`px-3 py-1 rounded-md text-sm ${isGeneratingSummary ? 'bg-blue-400 cursor-wait' : 'bg-blue-600 hover:bg-blue-700 text-white'}`}
                  disabled={isGeneratingSummary}
                >
                  {isGeneratingSummary ? (
                    <span className="flex items-center gap-2">
                      <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
                      </svg>
                      Generating...
                    </span>
                  ) : (
                    'Generate Summary'
                  )}
                </button>
              </>
            )}
            <button
              onClick={() => { setEditQuizId(null); setQuizForm({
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
                navigation_mode: 'free',
                negative_marking: false,
              }); setShowQuizModal(true); }}
              className="px-3 py-1 bg-primary-600 text-white rounded-md hover:bg-primary-700 text-sm"
            >
              New Quiz
            </button>
          </div>
        </div>
        <div className="flex justify-between items-center mb-4">
                    <h4 className="font-semibold">Questions ({questions.length})</h4>
                    <div className="flex items-center gap-2">
                      <label className="px-3 py-1 bg-gray-100 rounded-md text-sm cursor-pointer">
                        <input
                          type="file"
                          accept=".csv,text/csv"
                          onChange={(e) => handleCsvFile(e.target.files ? e.target.files[0] : null)}
                          className="hidden"
                        />
                        Import CSV
                      </label>
                      {isUploadingCsv && (
                        <span className="text-sm text-gray-500 ml-2">Uploading...</span>
                      )}
                      {uploadResults && (
                        <span className="text-sm text-gray-500 ml-2">Imported: {uploadResults.success}, Failed: {uploadResults.failed}</span>
                      )}
                      <button
                        onClick={() => setShowQuestionModal(true)}
                        className="px-3 py-1 bg-primary-600 text-white rounded-md hover:bg-primary-700 text-sm"
                      >
                        Add Question
                      </button>
                    </div>
                  </div>
                  
                  {loadingQuestions ? (
                    <div className="text-center py-6">
                      <p className="text-gray-500 text-sm">Loading questions...</p>
                    </div>
                  ) : questions.length === 0 ? (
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
                          <div className="mt-2 flex gap-2">
                            <button
                              onClick={() => handleEditQuestion(q)}
                              className="px-2 py-1 bg-blue-100 text-blue-700 rounded-md text-xs hover:bg-blue-200"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDeleteQuestion(q.id)}
                              className="px-2 py-1 bg-red-100 text-red-700 rounded-md text-xs hover:bg-red-200"
                            >
                              Delete
                            </button>
                          </div>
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
            <h3 className="text-xl font-bold mb-4">{editQuestionId ? 'Edit Question' : 'Add Question'}</h3>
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
                  disabled={isSavingQuestion}
                  className={`flex-1 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 ${isSavingQuestion ? 'opacity-60 cursor-not-allowed' : ''}`}
                >
                  {isSavingQuestion ? 'Saving...' : (editQuestionId ? 'Save Changes' : 'Add Question')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {summaryModalOpen && latestSummary && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 overflow-y-auto">
          <div className="bg-white rounded-lg p-6 max-w-3xl w-full mx-4 my-8 max-h-[80vh] overflow-auto">
            <h3 className="text-xl font-bold mb-3">Quiz Summary — {latestSummary.summary_json?.metadata?.quizTitle || latestSummary.summary_json?.quiz_title || latestSummary.summary_json?.quizId}</h3>
            <div className="space-y-2 text-sm text-gray-700">
              <div><strong>Generated:</strong> {new Date(latestSummary.generated_at).toLocaleString()}</div>
              <div><strong>Students (unique):</strong> {latestSummary.summary_json?.metadata?.numStudents ?? latestSummary.summary_json?.num_students}</div>
              <div><strong>Average Accuracy:</strong> {latestSummary.summary_json?.overall?.avgAccuracy ?? '-'}%</div>
              <div className="mt-3">
                <strong>Per-question stats:</strong>
                <div className="mt-2 text-xs space-y-2">
                  {latestSummary.summary_json?.questions?.map((q: any) => (
                    <div key={q.questionId} className="border rounded p-2">
                      <div className="flex justify-between">
                        <div className="font-medium">{q.questionText?.slice(0, 120)}</div>
                        <div className="text-xs text-gray-600">{q.points} pts</div>
                      </div>
                      <div className="text-xs text-gray-600 mt-1">Type: {q.questionType} — Attempts: {q.stats?.totalAttempts}</div>
                      <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2">
                        <div>
                          <strong className="text-sm">Options</strong>
                          <ul className="text-xs mt-1">
                            {(q.options || []).map((opt: any) => (
                              <li key={opt.optionId} className={`py-0.5 ${opt.isCorrect ? 'text-green-700' : ''}`}>
                                {opt.text} — selected: {opt.selectedCount}
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <strong className="text-sm">Stats</strong>
                          <div className="text-xs mt-1">Accuracy: {q.stats?.accuracy}%</div>
                          <div className="text-xs">Correct: {q.stats?.correct} | Incorrect: {q.stats?.incorrect}</div>
                          <div className="text-xs">Difficulty: {q.stats?.difficulty}</div>
                          {q.commonWrongAnswers && q.commonWrongAnswers.length > 0 && (
                            <div className="text-xs mt-1">Common wrong answers: {q.commonWrongAnswers.map((cw:any)=>cw.text || cw.option_text || '').join(', ')}</div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              {latestSummary.insights && (
                <div className="mt-3">
                  <strong>AI Insights:</strong>
                  <pre className="whitespace-pre-wrap bg-gray-50 p-3 rounded mt-2 text-xs">{latestSummary.insights}</pre>
                </div>
              )}
            </div>
            <div className="flex justify-end mt-4">
              <button onClick={() => setSummaryModalOpen(false)} className="px-4 py-2 bg-gray-200 rounded">Close</button>
            </div>
          </div>
        </div>
      )}
          {showCsvPreview && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 overflow-y-auto">
              <div className="bg-white rounded-lg p-6 max-w-3xl w-full mx-4 my-8">
                <h3 className="text-lg font-bold mb-3">CSV Import Preview</h3>
                <p className="text-sm text-gray-600 mb-3">Review parsed rows and edit before importing.</p>
                <div className="max-h-80 overflow-y-auto space-y-3">
                  {csvPreviewRows.map((r) => (
                    <div key={r.id} className="border p-3 rounded">
                      <div className="flex items-center gap-3 mb-2">
                        <input type="checkbox" checked={r.include} onChange={() => togglePreviewInclude(r.id)} />
                        <span className="font-medium">Row {r.row}</span>
                      </div>
                      <div className="mb-2">
                        <label className="text-sm">Question</label>
                        <textarea
                          value={r.question_text}
                          onChange={(e) => updatePreviewRow(r.id, { question_text: e.target.value })}
                          className="w-full border rounded p-2"
                          rows={2}
                        />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {r.options.map((opt: string, idx: number) => (
                          <div key={idx}>
                            <label className="text-sm">Option {idx + 1}</label>
                            <input
                              type="text"
                              value={opt}
                              onChange={(e) => {
                                const newOpts = [...r.options];
                                newOpts[idx] = e.target.value;
                                updatePreviewRow(r.id, { options: newOpts });
                              }}
                              className="w-full border rounded p-2"
                            />
                          </div>
                        ))}
                      </div>
                      <div className="mt-2">
                        <label className="text-sm">Correct Option</label>
                        <select
                          value={r.correct_index}
                          onChange={(e) => updatePreviewRow(r.id, { correct_index: Number(e.target.value) })}
                          className="w-full border rounded p-2"
                        >
                          <option value={-1}>-- select --</option>
                          {r.options.map((opt: string, idx: number) => (
                            <option key={idx} value={idx}>{idx + 1}. {opt || '(empty)'}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex gap-3 mt-4 justify-end">
                  <button onClick={() => { setShowCsvPreview(false); setCsvPreviewRows([]); }} className="px-4 py-2 border rounded">Cancel</button>
                  <button onClick={importCsvPreview} className="px-4 py-2 bg-primary-600 text-white rounded">Import Selected</button>
                </div>
              </div>
            </div>
          )}
    </div>
  );
}
