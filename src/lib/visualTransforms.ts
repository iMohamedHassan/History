import type { TopicContentSection } from '../../shared/types';

export type SectionVisualPattern = 'stages' | 'contrast' | 'checklist' | 'branches';

export interface InlineArrowChain {
  prefix: string | null;
  steps: string[];
}

/**
 * Splits Arabic "العنوان: الشرح" style bullets into a crisp flowchart node title and body.
 * Preserves the exact Arabic text without dropping or inventing content.
 */
export function splitBranchText(text: string): { title: string | null; body: string } {
  const cleaned = text.trim();
  const colonIdx = cleaned.indexOf(':');
  // Only split when the prefix looks like a genuine short label (<= 48 chars)
  if (colonIdx > 1 && colonIdx <= 48) {
    const candidateTitle = cleaned.slice(0, colonIdx).trim();
    const candidateBody = cleaned.slice(colonIdx + 1).trim();
    if (candidateBody.length > 0 && !candidateTitle.includes('http')) {
      return { title: candidateTitle, body: candidateBody };
    }
  }
  return { title: null, body: cleaned };
}

/**
 * Proper Arabic singular / dual / plural / 11+ count formatting.
 */
export function formatArabicCount(
  count: number,
  singular: string,
  dual: string,
  plural: string,
  elevenPlus?: string
): string {
  if (count === 1) return singular;
  if (count === 2) return dual;
  if (count >= 3 && count <= 10) return `${count} ${plural}`;
  if (elevenPlus) return `${count} ${elevenPlus}`;
  return `${count} ${singular.replace(/\s+واحد(ة)?(?=\s|$)/g, '').trim()}`;
}

/**
 * Extracts an inline arrow chain (e.g. "السبب ← التطور ← النتيجة") if a paragraph
 * or bullet contains explicit directional arrows between at least 2 meaningful steps.
 */
export function extractInlineChain(text: string): InlineArrowChain | null {
  const cleaned = text.trim();
  if (!cleaned.includes('←') && !cleaned.includes('→')) return null;

  let prefix: string | null = null;
  let body = cleaned;

  const colonIdx = cleaned.indexOf(':');
  const firstArrow = Math.min(
    cleaned.includes('←') ? cleaned.indexOf('←') : Number.POSITIVE_INFINITY,
    cleaned.includes('→') ? cleaned.indexOf('→') : Number.POSITIVE_INFINITY
  );

  // If a short label precedes the first arrow, keep it as the chain heading
  if (colonIdx > 1 && colonIdx <= 42 && colonIdx < firstArrow) {
    prefix = cleaned.slice(0, colonIdx).trim();
    body = cleaned.slice(colonIdx + 1).trim();
  }

  const separator = body.includes('←') ? '←' : '→';
  const rawSteps = body
    .split(separator)
    .map((s) => s.trim().replace(/^[-•·]\s*/, '').replace(/[؛،.]$/, '').trim())
    .filter((s) => s.length >= 2);

  if (rawSteps.length < 2) return null;
  // Avoid false positives when a single step is an entire long paragraph
  if (rawSteps.some((step) => step.length > 160)) return null;

  return { prefix, steps: rawSteps };
}

/**
 * Determines the most intuitive visual layout for a textbook section strictly
 * from its existing Arabic heading and bullet phrasing — zero invented data.
 */
export function classifySectionPattern(section: TopicContentSection): SectionVisualPattern {
  const heading = section.heading.trim();
  const bullets = section.bullets ?? [];

  if (bullets.length >= 2) {
    const stageHeadingRe = /مراحل|مرحلة|خطوات|تسلسل|مسار|تدرج|تطور/;
    const stageBulletRe = /^(المرحلة|الخطوة|أولاً|ثانياً|ثالثاً|رابعاً|خامساً|1[.)\-]|2[.)\-]|3[.)\-])/;
    const stageMatches = bullets.filter((b) => stageBulletRe.test(b.trim())).length;

    if (stageHeadingRe.test(heading) || stageMatches >= 2) {
      return 'stages';
    }

    const contrastHeadingRe = /مقارنة|الفرق|أوجه|مقابل|بين .* و/;
    if (contrastHeadingRe.test(heading) && bullets.length <= 4) {
      return 'contrast';
    }

    const checklistHeadingRe = /أهداف|أركان|شروط|دوافع|عوامل|مقومات|نتائج|ملامح|مرتكزات|مبادئ|أدوات|أساليب|أسباب/;
    if (checklistHeadingRe.test(heading) && bullets.length >= 3) {
      return 'checklist';
    }
  }

  return 'branches';
}
