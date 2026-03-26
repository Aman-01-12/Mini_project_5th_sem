// ai.service.ts – AI insights are now handled server-side in /api/summaries/generate.
// This file is kept as a no-op for backward compatibility.

export async function getInsightsFromAI(_summaryJson: any): Promise<string> {
  // AI calls are now handled by the backend during summary generation.
  return '';
}
