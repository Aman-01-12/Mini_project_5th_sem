import { supabase } from './supabase';
import type { QuizAttempt, StudentAnswer, AttemptAutosave, AttemptWithDetails } from '../types';

export const attemptService = {
  async createAttempt(quizId: string, studentId: string): Promise<QuizAttempt> {
    const { data: existingAttempts, error: countError } = await supabase
      .from('quiz_attempts')
      .select('attempt_number')
      .eq('quiz_id', quizId)
      .eq('student_id', studentId)
      .order('attempt_number', { ascending: false })
      .limit(1);

    if (countError) throw countError;

    const attemptNumber = existingAttempts && existingAttempts.length > 0
      ? existingAttempts[0].attempt_number + 1
      : 1;

    const { data, error } = await supabase
      .from('quiz_attempts')
      .insert({
        quiz_id: quizId,
        student_id: studentId,
        attempt_number: attemptNumber,
        status: 'in_progress',
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async getAttempt(attemptId: string): Promise<AttemptWithDetails | null> {
    const { data, error } = await supabase
      .from('quiz_attempts')
      .select(`
        *,
        quiz:quizzes(
          *,
          course:courses(*),
          questions(
            *,
            answer_options(*)
          )
        ),
        student_answers(*)
      `)
      .eq('id', attemptId)
      .single();

    if (error) throw error;
    return data;
  },

  async getAttemptsByStudent(studentId: string, quizId?: string): Promise<QuizAttempt[]> {
    let query = supabase
      .from('quiz_attempts')
      .select('*')
      .eq('student_id', studentId);

    if (quizId) {
      query = query.eq('quiz_id', quizId);
    }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  async getAttemptsByQuiz(quizId: string): Promise<QuizAttempt[]> {
    const { data, error } = await supabase
      .from('quiz_attempts')
      .select('*')
      .eq('quiz_id', quizId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  async updateAttempt(attemptId: string, updates: Partial<QuizAttempt>) {
    const { data, error } = await supabase
      .from('quiz_attempts')
      .update(updates)
      .eq('id', attemptId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async submitAttempt(attemptId: string, timeTakenSeconds: number) {
    const { data, error } = await supabase
      .from('quiz_attempts')
      .update({
        status: 'submitted',
        submitted_at: new Date().toISOString(),
        time_taken_seconds: timeTakenSeconds,
      })
      .eq('id', attemptId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async recordFocusLoss(attemptId: string) {
    const { data: attempt, error: getError } = await supabase
      .from('quiz_attempts')
      .select('focus_loss_count')
      .eq('id', attemptId)
      .single();

    if (getError) throw getError;

    const { data, error } = await supabase
      .from('quiz_attempts')
      .update({
        focus_loss_count: (attempt.focus_loss_count || 0) + 1,
      })
      .eq('id', attemptId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async saveAnswer(answer: Omit<StudentAnswer, 'id' | 'created_at' | 'updated_at'>) {
    const { data: existing, error: checkError } = await supabase
      .from('student_answers')
      .select('id')
      .eq('attempt_id', answer.attempt_id)
      .eq('question_id', answer.question_id)
      .single();

    if (checkError && checkError.code !== 'PGRST116') {
      throw checkError;
    }

    if (existing) {
      const { data, error } = await supabase
        .from('student_answers')
        .update(answer)
        .eq('id', existing.id)
        .select()
        .single();

      if (error) throw error;
      return data;
    } else {
      const { data, error } = await supabase
        .from('student_answers')
        .insert(answer)
        .select()
        .single();

      if (error) throw error;
      return data;
    }
  },

  async autosave(attemptId: string, answersData: Record<string, any>) {
    const { data, error } = await supabase
      .from('attempt_autosaves')
      .insert({
        attempt_id: attemptId,
        answers_data: answersData,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async getLatestAutosave(attemptId: string): Promise<AttemptAutosave | null> {
    const { data, error } = await supabase
      .from('attempt_autosaves')
      .select('*')
      .eq('attempt_id', attemptId)
      .order('saved_at', { ascending: false })
      .limit(1)
      .single();

    if (error && error.code !== 'PGRST116') {
      throw error;
    }

    return data || null;
  },

  async gradeAnswer(answerId: string, pointsAwarded: number, feedback?: string, gradedBy?: string) {
    const { data, error } = await supabase
      .from('student_answers')
      .update({
        points_awarded: pointsAwarded,
        feedback,
        graded_by: gradedBy,
        graded_at: new Date().toISOString(),
      })
      .eq('id', answerId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async calculateAndUpdateScore(attemptId: string) {
    const { data: answers, error: answersError } = await supabase
      .from('student_answers')
      .select('points_awarded, question:questions(points)')
      .eq('attempt_id', attemptId);

    if (answersError) throw answersError;

    const score = answers?.reduce((sum, a) => sum + (a.points_awarded || 0), 0) || 0;
    const maxScore = answers?.reduce((sum, a) => sum + (a.question?.points || 0), 0) || 0;
    const percentage = maxScore > 0 ? (score / maxScore) * 100 : 0;

    const { data, error } = await supabase
      .from('quiz_attempts')
      .update({
        score,
        max_score: maxScore,
        percentage,
        status: 'graded',
      })
      .eq('id', attemptId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },
};
