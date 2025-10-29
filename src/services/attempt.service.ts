import { supabase } from './supabase';

export const attemptService = {
  async createAttempt(quizId: string, studentId: string) {
    // compute next attempt_number for this student + quiz
    try {
      // use maybeSingle() so PostgREST doesn't return 406 when there are no rows
      const { data: lastAttempt, error: lastErr } = await supabase
        .from('quiz_attempts')
        .select('attempt_number')
        .eq('quiz_id', quizId)
        .eq('student_id', studentId)
        .order('attempt_number', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (lastErr && lastErr.code !== 'PGRST116') {
        // ignore "no rows" style errors, rethrow others
        throw lastErr;
      }

      const nextAttemptNumber = (lastAttempt?.attempt_number ?? 0) + 1;

      const { data, error } = await supabase
        .from('quiz_attempts')
        .insert({
          quiz_id: quizId,
          student_id: studentId,
          attempt_number: nextAttemptNumber,
          started_at: new Date().toISOString(),
          status: 'in_progress',
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (err) {
      throw err;
    }
  },

  async getAttempt(attemptId: string) {
    const { data, error } = await supabase
      .from('quiz_attempts')
      // include student_answers and their awarded points / selected options
      .select('*, student_answers(*)')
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

  async incrementFocusLoss(attemptId: string) {
    // Focus-loss removed from frontend. Keep function as a no-op to avoid breaking callers.
    return null;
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
    // use maybeSingle to avoid 406 if there are no autosaves
    const { data, error } = await supabase
      .from('attempt_autosaves')
      .select('*')
      .eq('attempt_id', attemptId)
      .order('saved_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;

    return data || null;
  },

  async gradeAnswer(answerId: string, points: number) {
    const { data, error } = await supabase
      .from('student_answers')
      .update({ points_awarded: points })
      .eq('id', answerId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async calculateAndUpdateScore(attemptId: string) {
    // sum points_awarded for the attempt
    const { data: sumData, error: sumErr } = await supabase
      .from('student_answers')
      .select('points_awarded', { count: 'exact', head: false })
      .eq('attempt_id', attemptId);

    if (sumErr) throw sumErr;

    // sum points_awarded (treat null as 0)
    const total = (sumData || []).reduce((acc: number, row: any) => acc + (row.points_awarded || 0), 0);

    // update the attempt score
    const { data: updatedAttempt, error: updateErr } = await supabase
      .from('quiz_attempts')
      .update({ score: total })
      .eq('id', attemptId)
      .select()
      .single();

    if (updateErr) throw updateErr;
    return updatedAttempt;
  },
};
