import { apiFetch } from './api';

export const quizService = {
  async getQuiz(id: string) {
    return apiFetch(`/api/quizzes/${id}`);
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

  async getQuizzesByCourse(courseId: string) {
    return apiFetch(`/api/quizzes/by-course/${courseId}`);
  },

  async getQuizzesByStudent(): Promise<any[]> {
    return apiFetch<any[]>('/api/quizzes/by-student');
  },

  async createQuiz(payload: any) {
    return apiFetch('/api/quizzes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getQuestions(quizId: string) {
    return apiFetch(`/api/quizzes/${quizId}/questions`);
  },

  async createQuestion(payload: any) {
    return apiFetch('/api/quizzes/questions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async createAnswerOption(payload: any) {
    return apiFetch('/api/quizzes/answer-options', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateQuestion(questionId: string, updates: any, options?: any[]) {
    return apiFetch(`/api/quizzes/questions/${questionId}`, {
      method: 'PUT',
      body: JSON.stringify({ ...updates, options }),
    });
  },

  async deleteAnswerOptionsByQuestion(questionId: string) {
    // Handled server-side by deleteQuestion; kept as no-op for compatibility
    return true;
  },

  async deleteQuestion(questionId: string) {
    return apiFetch(`/api/quizzes/questions/${questionId}`, { method: 'DELETE' });
  },

  async updateQuiz(quizId: string, updates: any) {
    return apiFetch(`/api/quizzes/${quizId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  },
};
