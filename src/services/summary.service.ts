import { apiFetch } from './api';

// Generate a quiz summary via the backend (which handles all DB queries + AI)
export async function generateQuizSummary(quizId: string, _teacherId?: string) {
  return apiFetch('/api/summaries/generate', {
    method: 'POST',
    body: JSON.stringify({ quiz_id: quizId }),
  });
}

export async function getLatestSummaryForQuiz(quizId: string) {
  return apiFetch(`/api/summaries/latest/${quizId}`);
}
