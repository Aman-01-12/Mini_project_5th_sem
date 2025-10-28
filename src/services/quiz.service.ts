import { supabase } from './supabase';
import type { Quiz, Question, AnswerOption, QuizWithDetails } from '../types';

export const quizService = {
  async createQuiz(quiz: Omit<Quiz, 'id' | 'created_at' | 'updated_at'>) {
    const { data, error } = await supabase
      .from('quizzes')
      .insert(quiz)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async getQuizzesByCourse(courseId: string): Promise<Quiz[]> {
    const { data, error } = await supabase
      .from('quizzes')
      .select('*')
      .eq('course_id', courseId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  async getQuiz(quizId: string): Promise<QuizWithDetails | null> {
    const { data, error } = await supabase
      .from('quizzes')
      .select(`
        *,
        course:courses(*),
        questions(
          *,
          answer_options(*)
        )
      `)
      .eq('id', quizId)
      .single();

    if (error) throw error;
    return data;
  },

  async updateQuiz(quizId: string, updates: Partial<Quiz>) {
    const { data, error } = await supabase
      .from('quizzes')
      .update(updates)
      .eq('id', quizId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async deleteQuiz(quizId: string) {
    const { error } = await supabase
      .from('quizzes')
      .delete()
      .eq('id', quizId);

    if (error) throw error;
  },

  async createQuestion(question: Omit<Question, 'id' | 'created_at' | 'updated_at'>) {
    const { data, error } = await supabase
      .from('questions')
      .insert(question)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async updateQuestion(questionId: string, updates: Partial<Question>) {
    const { data, error } = await supabase
      .from('questions')
      .update(updates)
      .eq('id', questionId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async deleteQuestion(questionId: string) {
    const { error } = await supabase
      .from('questions')
      .delete()
      .eq('id', questionId);

    if (error) throw error;
  },

  async createAnswerOption(option: Omit<AnswerOption, 'id' | 'created_at'>) {
    const { data, error } = await supabase
      .from('answer_options')
      .insert(option)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async updateAnswerOption(optionId: string, updates: Partial<AnswerOption>) {
    const { data, error } = await supabase
      .from('answer_options')
      .update(updates)
      .eq('id', optionId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async deleteAnswerOption(optionId: string) {
    const { error } = await supabase
      .from('answer_options')
      .delete()
      .eq('id', optionId);

    if (error) throw error;
  },

  async getQuestions(quizId: string): Promise<Question[]> {
    const { data, error } = await supabase
      .from('questions')
      .select('*, answer_options(*)')
      .eq('quiz_id', quizId)
      .order('order_index', { ascending: true });

    if (error) throw error;
    return data || [];
  },
};
