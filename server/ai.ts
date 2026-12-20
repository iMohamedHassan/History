import { GoogleGenAI } from '@google/genai';
import type { EssayEvaluationResult, Lesson, Question } from '../shared/types';

const MODEL = 'gemini-helium';

function getClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function isAiAvailable(): boolean {
  return getClient() !== null;
}

/**
 * Source-bounded explanation using ONLY approved curriculum facts for the lesson.
 */
export async function generateSourceBoundedExplanation(
  question: Question,
  lesson: Lesson,
  studentAnswer: string
): Promise<{ explanation: string; sourceCitation: string } | null> {
  const ai = getClient();
  if (!ai) return null;

  const lessonFacts = lesson.topics
    .map((t) => `- ${t.title} (${t.sourcePageRef}): ${t.keyFacts.join(' | ')}`)
    .join('\n');

  const prompt = [
    'أنت معلم تاريخ مصري متخصص في الصف الثاني الثانوي (البكالوريا المصرية).',
    'اشرح للطالب سبب صحة الإجابة الصحيحة ولماذا قد تكون إجابته غير دقيقة، اعتماداً فقط على الحقائق التالية من المصدر المعتمد دون اختراع أي معلومة أو رقم صفحة غير مذكور:',
    `الدرس: ${lesson.title}`,
    `الحقائق المعتمدة:\n${lessonFacts}`,
    `السؤال: ${question.prompt}`,
    `الإجابة الصحيحة المعتمدة: ${JSON.stringify(question.correctAnswer)}`,
    `إجابة الطالب: ${studentAnswer}`,
    'اكتب شرحاً عربياً واضحاً ومختصراً (3–5 جمل) يشجع الفهم التاريخي والسببية ويشير للمصدر المذكور فقط.',
  ].join('\n\n');

  try {
    const interaction = await ai.interactions.create({
      model: MODEL,
      input: prompt,
      system_instruction: 'لا تخترع تواريخ أو أسماء أو أرقام صفحات رسمية غير موجودة في الحقائق المقدمة. اكتب بالعربية الفصحى المبسطة.',
      store: false,
    });
    const text = interaction.output_text?.trim();
    if (!text) return null;
    return {
      explanation: text,
      sourceCitation: question.sourcePageRef,
    };
  } catch (err) {
    console.warn('AI explanation fallback:', err instanceof Error ? err.message : 'unknown error');
    return null;
  }
}

/**
 * Optional AI-assisted formative essay assessment strictly bounded by rubric and model answer outline.
 * Never presented as an official teacher grade.
 */
export async function evaluateEssayWithAi(
  question: Question,
  studentAnswer: string
): Promise<EssayEvaluationResult | null> {
  const ai = getClient();
  if (!ai || !studentAnswer.trim()) return null;

  const rubricText = (question.rubric ?? [])
    .map((c) => `- id: ${c.id}, المعيار: ${c.label} (${c.points} نقاط): ${c.description}`)
    .join('\n');

  const prompt = [
    'قيّم إجابة الطالب التالية تقييماً تكوينياً استرشادياً وفق معايير التصحيح (Rubric) والإجابة الاسترشادية المعتمدة فقط.',
    `السؤال: ${question.prompt}`,
    `الإجابة الاسترشادية المقترحة: ${question.modelAnswerOutline ?? question.explanation}`,
    `معايير التصحيح:\n${rubricText}`,
    `إجابة الطالب: ${studentAnswer}`,
    'أعد تقييماً دقيقاً بالعربية يحدد نقاط القوة والفجوات وملاحظات البنية والتسلسل الزمني والمنطق السببي والأدلة. إذا كانت الإجابة غامضة اضبط needsHumanReview على true وconfidence على low.',
  ].join('\n\n');

  try {
    const interaction = await ai.interactions.create({
      model: MODEL,
      input: prompt,
      system_instruction: 'هذا تقييم تكويني استرشادي وليس درجة رسمية. قيّم بعدل وموضوعية بناءً على المعايير المحددة فقط.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
            needsHumanReview: { type: 'boolean' },
            strengths: { type: 'array', items: { type: 'string' } },
            gaps: { type: 'array', items: { type: 'string' } },
            structureFeedback: { type: 'string' },
            criteria: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  criterionId: { type: 'string' },
                  earnedPoints: { type: 'number' },
                  missingHint: { type: 'string' },
                  met: { type: 'boolean' },
                },
                required: ['criterionId', 'earnedPoints', 'missingHint', 'met'],
              },
            },
          },
          required: ['confidence', 'needsHumanReview', 'strengths', 'gaps', 'structureFeedback', 'criteria'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    const rubric = question.rubric ?? [];
    const maxScore = rubric.reduce((s, r) => s + r.points, 0);
    const mappedCriteria = rubric.map((r) => {
      const found = Array.isArray(parsed.criteria)
        ? parsed.criteria.find((c: { criterionId?: string }) => c.criterionId === r.id)
        : undefined;
      const earned = found ? Math.max(0, Math.min(r.points, Number(found.earnedPoints) || 0)) : 0;
      return {
        criterionId: r.id,
        label: r.label,
        maxPoints: r.points,
        earnedPoints: Math.round(earned * 2) / 2,
        matchedKeywords: [],
        missingHint: String(found?.missingHint ?? ''),
        met: Boolean(found?.met),
      };
    });
    const formativeScore = Math.round(mappedCriteria.reduce((s, c) => s + c.earnedPoints, 0) * 2) / 2;

    return {
      source: 'gemini_source_bounded',
      isOfficialGrade: false,
      formativeScore,
      maxScore,
      confidence: parsed.confidence === 'high' || parsed.confidence === 'medium' ? parsed.confidence : 'low',
      needsHumanReview: Boolean(parsed.needsHumanReview) || parsed.confidence === 'low',
      criteria: mappedCriteria,
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths.map(String) : [],
      gaps: Array.isArray(parsed.gaps) ? parsed.gaps.map(String) : [],
      structureFeedback: String(parsed.structureFeedback ?? ''),
      disclaimer: 'هذا تقييم تكويني استرشادي مولَّد بالذكاء الاصطناعي وفق معايير التصحيح (Rubric) وليس درجة رسمية من المعلم.',
    };
  } catch (err) {
    console.warn('AI essay evaluation fallback:', err instanceof Error ? err.message : 'unknown error');
    return null;
  }
}

/**
 * Generate a draft additional question into the Admin Review Queue (never published automatically).
 */
export async function generateQuestionDraftForReview(
  lesson: Lesson,
  topicId: string,
  skill: string,
  difficulty: string
): Promise<{
  prompt: string;
  options: Array<{ id: string; text: string; misconception?: string }>;
  correctAnswer: string;
  hint: string;
  explanation: string;
  conceptNote: string;
  reinforcementNote: string;
} | null> {
  const ai = getClient();
  if (!ai) return null;

  const topic = lesson.topics.find((t) => t.id === topicId) ?? lesson.topics[0];
  if (!topic) return null;

  const prompt = [
    'أنشئ سؤال اختيار من متعدد واحد فقط باللغة العربية ومبني حصرياً على الحقائق التالية من المصدر المعتمد:',
    `الدرس: ${lesson.title}`,
    `الموضوع: ${topic.title}`,
    `المصدر: ${topic.sourcePageRef}`,
    `الحقائق: ${topic.keyFacts.join(' | ')}`,
    `المهارة المطلوبة: ${skill}`,
    `مستوى الصعوبة: ${difficulty}`,
    'تأكد من وجود خيار واحد صحيح فقط، واذكر سبب الخطأ المحتمل لكل خيار خاطئ، وتلميحاً لا يكشف الإجابة، وشرحاً تعليمياً دقيقاً.',
  ].join('\n');

  try {
    const interaction = await ai.interactions.create({
      model: MODEL,
      input: prompt,
      system_instruction: 'لا تخترع حقائق تاريخية غير موجودة في النص المعطى. اكتب أربعة خيارات بمفاتيح أ، ب، ج، د.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            prompt: { type: 'string' },
            options: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  text: { type: 'string' },
                  misconception: { type: 'string' },
                },
                required: ['id', 'text'],
              },
            },
            correctAnswer: { type: 'string' },
            hint: { type: 'string' },
            explanation: { type: 'string' },
            conceptNote: { type: 'string' },
            reinforcementNote: { type: 'string' },
          },
          required: ['prompt', 'options', 'correctAnswer', 'hint', 'explanation', 'conceptNote', 'reinforcementNote'],
        },
      },
    });
    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    if (!parsed.prompt || !Array.isArray(parsed.options) || parsed.options.length !== 4) {
      return null;
    }
    return parsed;
  } catch (err) {
    console.warn('AI question generation failed:', err instanceof Error ? err.message : 'unknown error');
    return null;
  }
}
