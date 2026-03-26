import { Router, Request, Response } from 'express';
import { query } from '../db';
import { authMiddleware } from '../middleware/auth';

const router = Router();
router.use(authMiddleware);

// POST /api/summaries/generate — generate quiz summary (heavy compute done on server)
router.post('/generate', async (req: Request, res: Response) => {
  try {
    const { quiz_id } = req.body;
    const teacherId = req.user!.userId;

    // 1. Get quiz metadata
    const quizResult = await query('SELECT id, title, passing_score FROM quizzes WHERE id = $1', [quiz_id]);
    if (quizResult.rows.length === 0) return res.status(404).json({ error: 'Quiz not found' });
    const quiz = quizResult.rows[0];

    // 2. Fetch submitted/graded attempts
    const attemptsResult = await query(
      `SELECT * FROM quiz_attempts WHERE quiz_id = $1 AND status IN ('submitted', 'graded')
       ORDER BY submitted_at DESC`,
      [quiz_id]
    );
    const attemptsAll = attemptsResult.rows;

    // Latest attempt per student
    const latestByStudent = new Map<string, any>();
    attemptsAll.forEach((a: any) => {
      if (!latestByStudent.has(a.student_id)) latestByStudent.set(a.student_id, a);
    });
    const latestAttempts = Array.from(latestByStudent.values());
    const latestAttemptIds = latestAttempts.map((a: any) => a.id);

    // 3. Fetch student answers for latest attempts
    let answersForLatest: any[] = [];
    if (latestAttemptIds.length > 0) {
      const ansResult = await query(
        'SELECT * FROM student_answers WHERE attempt_id = ANY($1)',
        [latestAttemptIds]
      );
      answersForLatest = ansResult.rows;
    }

    // 4. Fetch questions
    const questionsResult = await query(
      'SELECT id, question_text, question_type, points FROM questions WHERE quiz_id = $1',
      [quiz_id]
    );
    const questions = questionsResult.rows;

    // 5. Fetch answer options
    const questionIds = questions.map((q: any) => q.id);
    let answerOptions: any[] = [];
    if (questionIds.length > 0) {
      const optsResult = await query(
        'SELECT id, question_id, option_text, is_correct FROM answer_options WHERE question_id = ANY($1)',
        [questionIds]
      );
      answerOptions = optsResult.rows;
    }

    // Build option lookup
    const optionMapByQuestion = new Map<string, Map<string, string>>();
    answerOptions.forEach((opt: any) => {
      if (!optionMapByQuestion.has(opt.question_id)) optionMapByQuestion.set(opt.question_id, new Map());
      optionMapByQuestion.get(opt.question_id)?.set(opt.id, opt.option_text);
    });

    // Answers grouped by question
    const answersByQuestion = new Map<string, any[]>();
    answersForLatest.forEach((ans: any) => {
      if (!answersByQuestion.has(ans.question_id)) answersByQuestion.set(ans.question_id, []);
      answersByQuestion.get(ans.question_id)!.push(ans);
    });

    const numStudents = latestAttempts.length;
    const latestAttemptsWithPct = latestAttempts.map((a: any) => {
      const copy = { ...a };
      if (copy.percentage == null) {
        if (copy.score != null && copy.max_score != null && Number(copy.max_score) > 0) {
          copy.percentage = (Number(copy.score) / Number(copy.max_score)) * 100;
        } else {
          copy.percentage = 0;
        }
      }
      return copy;
    });

    const avgScore = latestAttemptsWithPct.reduce((s: number, a: any) => s + (a.percentage || 0), 0) / Math.max(1, numStudents);
    const passCount = latestAttemptsWithPct.reduce((c: number, a: any) =>
      c + ((quiz.passing_score != null && a.percentage >= quiz.passing_score) ? 1 : 0), 0);
    const passRate = numStudents === 0 ? 0 : (passCount / numStudents) * 100;

    // Per-question
    const qMap = new Map(questions.map((q: any) => [q.id, q]));
    const perQuestion: any[] = [];

    qMap.forEach((qInfo: any, qid: string) => {
      const ansList = answersByQuestion.get(qid) || [];
      let total = ansList.length;
      let correct = 0;
      let incorrect = 0;

      const optionCounts: Record<string, number> = {};
      const freeTextWrong: Record<string, number> = {};
      ansList.forEach((a: any) => {
        if (qInfo.question_type?.startsWith('mcq')) {
          const sel = a.selected_option_ids || [];
          if (Array.isArray(sel)) sel.forEach((oid: string) => { optionCounts[oid] = (optionCounts[oid] || 0) + 1; });
        } else {
          if (!a.is_correct) {
            const txt = (a.answer_text || '').trim();
            if (txt) freeTextWrong[txt] = (freeTextWrong[txt] || 0) + 1;
          }
        }
      });

      const optsMap = optionMapByQuestion.get(qid) || new Map();
      const optionsOut: any[] = [];
      optsMap.forEach((text: string, optId: string) => {
        const isCorrect = answerOptions.find((o: any) => o.id === optId)?.is_correct || false;
        optionsOut.push({ optionId: optId, text, isCorrect, selectedCount: optionCounts[optId] || 0 });
      });

      const common_incorrect: any[] = [];
      if (Object.keys(freeTextWrong).length > 0) {
        const pairs = Object.entries(freeTextWrong).sort((a, b) => b[1] - a[1]).slice(0, 5);
        for (const [txt, cnt] of pairs) common_incorrect.push({ text: txt, count: cnt });
      }

      if (qInfo.question_type?.startsWith('mcq')) {
        total = optionsOut.reduce((s, o) => s + (o.selectedCount || 0), 0);
        correct = optionsOut.reduce((s, o) => s + (o.isCorrect ? (o.selectedCount || 0) : 0), 0);
        incorrect = total - correct;
      } else {
        correct = ansList.reduce((c: number, a: any) => c + (a.is_correct ? 1 : 0), 0);
        incorrect = total - correct;
      }

      const accuracy = total === 0 ? 0 : (correct / total) * 100;
      let difficulty = 'Medium';
      if (accuracy >= 80) difficulty = 'Easy';
      else if (accuracy < 60) difficulty = 'Hard';

      perQuestion.push({
        questionId: qid, questionText: qInfo.question_text, questionType: qInfo.question_type,
        points: qInfo.points || 1, options: optionsOut,
        stats: { totalAttempts: total, correct, incorrect, accuracy: Number(accuracy.toFixed(2)), difficulty },
        commonWrongAnswers: common_incorrect,
      });
    });

    const avgAccuracy = Number((perQuestion.reduce((s, q) => s + (q.stats.accuracy || 0), 0) / Math.max(1, perQuestion.length)).toFixed(2));
    const sortedByAccuracy = [...perQuestion].sort((a, b) => a.stats.accuracy - b.stats.accuracy);
    const hardestQuestions = sortedByAccuracy.slice(0, 3).map(q => ({ questionId: q.questionId, accuracy: q.stats.accuracy }));
    const easiestQuestions = [...sortedByAccuracy].reverse().slice(0, 3).map(q => ({ questionId: q.questionId, accuracy: q.stats.accuracy }));
    const distribution = { easy: 0, medium: 0, hard: 0 };
    perQuestion.forEach(q => {
      if (q.stats.difficulty === 'Easy') distribution.easy++;
      else if (q.stats.difficulty === 'Hard') distribution.hard++;
      else distribution.medium++;
    });

    const summary = {
      quizId: quiz_id,
      metadata: { quizTitle: quiz.title, generatedAt: new Date().toISOString(), numStudents, passingScore: quiz.passing_score },
      questions: perQuestion,
      overall: { avgAccuracy, hardestQuestions, easiestQuestions, distribution },
    };

    // Insert into quiz_summaries
    const insertResult = await query(
      `INSERT INTO quiz_summaries (quiz_id, generated_by, summary_json) VALUES ($1, $2, $3) RETURNING *`,
      [quiz_id, teacherId, JSON.stringify(summary)]
    );

    // 6. Call AI for insights (optional)
    let insightsText = '';
    try {
      const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
      if (OPENROUTER_API_KEY) {
        const model = process.env.OPENROUTER_MODEL || 'qwen/qwen-2.5-72b-instruct';
        const prompt = `You are an education assistant. Given the following quiz summary JSON, provide a concise (max 300 words) set of insights:\n- key weaknesses,\n- suggested teaching interventions,\n- recommended next topics.\nRespond with short bullet points and a one-line action plan.\n\nSummary JSON:\n${JSON.stringify(summary, null, 2)}`;

        const aiRes = await fetch(process.env.OPENROUTER_URL || 'https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${OPENROUTER_API_KEY}` },
          body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], temperature: 0.2, max_tokens: 800 }),
        });
        if (aiRes.ok) {
          const aiData = await aiRes.json();
          insightsText = aiData.choices?.[0]?.message?.content || '';
          await query(
            'UPDATE quiz_summaries SET insights = $1, generated_at = NOW() WHERE id = $2',
            [insightsText, insertResult.rows[0].id]
          );
        }
      }
    } catch (aiErr) {
      console.warn('AI insights generation failed:', aiErr);
    }

    return res.json({ summary, insights: insightsText, summaryRow: insertResult.rows[0] });
  } catch (err: any) {
    console.error('Generate summary error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/summaries/latest/:quizId
router.get('/latest/:quizId', async (req: Request, res: Response) => {
  try {
    const result = await query(
      'SELECT * FROM quiz_summaries WHERE quiz_id = $1 ORDER BY generated_at DESC LIMIT 1',
      [req.params.quizId]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'No summary found' });
    return res.json(result.rows[0]);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
