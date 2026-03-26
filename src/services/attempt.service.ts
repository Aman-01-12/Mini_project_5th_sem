import { apiFetch } from './api';

export const attemptService = {
  async createAttempt(quizId: string, _studentId: string) {
    return apiFetch('/api/attempts', {
      method: 'POST',
      body: JSON.stringify({ quiz_id: quizId }),
    });
  },

  async getAttempt(attemptId: string) {
    return apiFetch(`/api/attempts/${attemptId}`);
  },

  async getAttemptsByStudent(_studentId: string, quizId?: string): Promise<any[]> {
    const qs = quizId ? `?quiz_id=${quizId}` : '';
    return apiFetch(`/api/attempts/by-student/list${qs}`);
  },

  async getAttemptsByQuiz(quizId: string): Promise<any[]> {
    return apiFetch(`/api/attempts/by-quiz/${quizId}`);
  },

  async updateAttempt(attemptId: string, updates: any) {
    return apiFetch(`/api/attempts/${attemptId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  },

  async submitAttempt(attemptId: string, timeTakenSeconds: number) {
    return apiFetch(`/api/attempts/${attemptId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ time_taken_seconds: timeTakenSeconds }),
    });
  },

  async incrementFocusLoss(_attemptId: string) {
    return null;
  },

  async saveAnswer(answer: any) {
    return apiFetch('/api/attempts/answers', {
      method: 'POST',
      body: JSON.stringify(answer),
    });
  },

  async autosave(attemptId: string, answersData: Record<string, any>) {
    return apiFetch('/api/attempts/autosave', {
      method: 'POST',
      body: JSON.stringify({ attempt_id: attemptId, answers_data: answersData }),
    });
  },

  async getLatestAutosave(attemptId: string): Promise<any | null> {
    const data = await apiFetch(`/api/attempts/${attemptId}/latest-autosave`);
    return data || null;
  },

  async gradeAnswer(answerId: string, points: number) {
    return apiFetch(`/api/attempts/answers/${answerId}/grade`, {
      method: 'PUT',
      body: JSON.stringify({ points_awarded: points }),
    });
  },

  async calculateAndUpdateScore(attemptId: string) {
    return apiFetch(`/api/attempts/${attemptId}/calculate-score`, {
      method: 'POST',
    });
  },
};
