import { supabase } from './supabase';

export const quizService = {
  async getQuiz(id: string) {
    // fetch quiz row
    const { data: quiz, error: quizErr } = await supabase
      .from('quizzes')
      .select('*')
      .eq('id', id)
      .single();
    if (quizErr) {
      console.error('getQuiz: failed to fetch quiz', quizErr);
      throw quizErr;
    }

    // fetch questions + answer_options separately
    const { data: questions, error: questionsErr } = await supabase
      .from('questions')
      .select(`
        *,
        answer_options (
          id,
          option_text,
          is_correct,
          order_index
        )
      `)
      .eq('quiz_id', id)
      .order('order_index', { ascending: true });

    if (questionsErr) {
      console.error('getQuiz: failed to fetch questions', questionsErr);
      throw questionsErr;
    }

    return { ...quiz, questions: questions || [] };
  },

  async getQuizTotal(id: string) {
    try {
      const quiz = await this.getQuiz(id);
      if (!quiz) return null;
      if (typeof quiz.total_points === 'number') return quiz.total_points;
      if (Array.isArray(quiz.questions)) {
        return quiz.questions.reduce((s: number, q: any) => s + (Number(q.points) || 0), 0);
      }
      return null;
    } catch (err) {
      console.error('getQuizTotal error', err);
      return null;
    }
  },
  
  // fetch quizzes for a specific course
  async getQuizzesByCourse(courseId: string) {
    try {
      const { data, error } = await supabase
        .from('quizzes')
        .select('*')
        .eq('course_id', courseId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (err) {
      console.error('getQuizzesByCourse error', err);
      throw err;
    }
  },
  
  async createQuiz(payload: any) {
    try {
      const { data, error } = await supabase
        .from('quizzes')
        .insert(payload)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (err) {
      console.error('createQuiz error', err);
      throw err;
    }
  },

  async getQuestions(quizId: string) {
    try {
      const { data, error } = await supabase
        .from('questions')
        .select('*')
        .eq('quiz_id', quizId)
        .order('order_index', { ascending: true });

      if (error) throw error;
      return data || [];
    } catch (err) {
      console.error('getQuestions error', err);
      throw err;
    }
  },

  async createQuestion(payload: any) {
    try {
      const { data, error } = await supabase
        .from('questions')
        .insert(payload)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (err) {
      console.error('createQuestion error', err);
      throw err;
    }
  },

  async createAnswerOption(payload: any) {
    try {
      const { data, error } = await supabase
        .from('answer_options')
        .insert(payload)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (err) {
      console.error('createAnswerOption error', err);
      throw err;
    }
  },

  async updateQuiz(quizId: string, updates: any) {
    try {
      const { data, error } = await supabase
        .from('quizzes')
        .update(updates)
        .eq('id', quizId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (err) {
      console.error('updateQuiz error', err);
      throw err;
    }
  },
};
