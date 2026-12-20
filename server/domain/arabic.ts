/**
 * Arabic text normalization, safe fill-in answer verification,
 * and near-duplicate detection for curriculum integrity checks.
 */

const ARABIC_DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED]/g;
const TATWEEL = /\u0640/g;
const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toWesternDigits(input: string): string {
  let out = input;
  for (let i = 0; i < 10; i++) {
    out = out.replaceAll(ARABIC_INDIC_DIGITS[i], String(i));
  }
  return out;
}

export function normalizeArabic(input: string): string {
  if (!input) return '';
  let text = String(input);
  text = toWesternDigits(text);
  // Strip diacritics & tatweel
  text = text.replace(ARABIC_DIACRITICS, '').replace(TATWEEL, '');
  // Normalize common hamza/alif variants
  text = text.replace(/[أإآٱ]/g, 'ا');
  // Normalize alif maqsura and ta marbuta for harmless spelling variance
  text = text.replace(/ى/g, 'ي');
  text = text.replace(/ة/g, 'ه');
  // Remove punctuation/quotes/brackets while preserving letters, numbers, and spaces
  text = text.replace(/[.,،؛;:!?؟"'«»()[\]{}\-–—_/\\|+*=<>•·]/g, ' ');
  // Collapse whitespace
  text = text.replace(/\s+/g, ' ').trim().toLowerCase();
  return text;
}

/** Remove optional trailing year marker "م" or "ق م" only for year-only normalization when explicit */
export function stripLeadingDefiniteArticle(normalized: string): string {
  return normalized
    .split(' ')
    .map((word) => (word.length > 4 && word.startsWith('ال') ? word.slice(2) : word))
    .join(' ');
}

function extractNumbers(text: string): string[] {
  return toWesternDigits(text).match(/\d+/g) ?? [];
}

/**
 * Check a student's fill-in or short answer against canonical correct answer(s)
 * and approved alternative spellings.
 * Never accepts materially different historical numbers/dates!
 */
export function matchArabicAnswer(
  studentInput: string,
  canonical: string,
  acceptedAlternatives: string[] = []
): { matched: boolean; uncertain: boolean; normalizedInput: string; matchedCandidate?: string } {
  const normInput = normalizeArabic(studentInput);
  if (!normInput) {
    return { matched: false, uncertain: false, normalizedInput: normInput };
  }

  const candidates = [canonical, ...acceptedAlternatives].filter(Boolean);
  const inputNums = extractNumbers(studentInput);

  for (const candidate of candidates) {
    const normCand = normalizeArabic(candidate);
    if (!normCand) continue;

    // 1. Exact normalized match
    if (normInput === normCand) {
      return { matched: true, uncertain: false, normalizedInput: normInput, matchedCandidate: candidate };
    }

    // 2. Match without leading "ال" (only if numeric signatures match exactly)
    const candNums = extractNumbers(candidate);
    if (inputNums.length === candNums.length && inputNums.every((n, i) => n === candNums[i])) {
      if (stripLeadingDefiniteArticle(normInput) === stripLeadingDefiniteArticle(normCand)) {
        return { matched: true, uncertain: false, normalizedInput: normInput, matchedCandidate: candidate };
      }

      // 3. Year-only tolerance: "1899م" vs "1899"
      if (candNums.length === 1 && inputNums.length === 1 && normCand === `${candNums[0]}م` && normInput === candNums[0]) {
        return { matched: true, uncertain: false, normalizedInput: normInput, matchedCandidate: candidate };
      }
      if (candNums.length === 1 && inputNums.length === 1 && normCand === candNums[0] && normInput === `${inputNums[0]}م`) {
        return { matched: true, uncertain: false, normalizedInput: normInput, matchedCandidate: candidate };
      }
    }
  }

  // Flag multi-word numeric mismatch as definitively wrong (never uncertain!)
  const canonicalNums = extractNumbers(canonical);
  if (canonicalNums.length > 0 && inputNums.length > 0) {
    const sameNums = canonicalNums.length === inputNums.length && canonicalNums.every((n, i) => n === inputNums[i]);
    if (!sameNums) {
      return { matched: false, uncertain: false, normalizedInput: normInput };
    }
  }

  // Check if student wrote a close phrasing containing the full normalized canonical term (multi-token)
  // For single numeric values (years), require exact match above.
  const normCanonical = normalizeArabic(canonical);
  if (canonicalNums.length === 0 && normCanonical.length >= 4 && normInput.includes(normCanonical) && normInput.length <= normCanonical.length + 18) {
    return { matched: true, uncertain: false, normalizedInput: normInput, matchedCandidate: canonical };
  }

  // Mild uncertain check strictly for human-review indication on longer non-numeric responses
  if (canonicalNums.length === 0 && normInput.length >= 4) {
    const sim = tokenJaccardSimilarity(normInput, normCanonical);
    if (sim >= 0.65 && sim < 1) {
      return { matched: false, uncertain: true, normalizedInput: normInput };
    }
  }

  return { matched: false, uncertain: false, normalizedInput: normInput };
}

export function tokenizeArabic(text: string): Set<string> {
  const stopWords = new Set(['في', 'من', 'علي', 'الي', 'عن', 'مع', 'ان', 'او', 'ثم', 'كما', 'هذا', 'هذه', 'التي', 'الذي', 'بين', 'بعد', 'قبل', 'عام', 'سنه', 'م', 'ق']);
  const tokens = normalizeArabic(text)
    .split(' ')
    .filter((t) => t.length >= 2 && !stopWords.has(t))
    .map((t) => {
      if (t.length >= 6 && (t.startsWith('ل') || t.startsWith('ب') || t.startsWith('و') || t.startsWith('ف'))) {
        return t.slice(1);
      }
      return t;
    });
  return new Set(tokens);
}

export function tokenJaccardSimilarity(a: string, b: string): number {
  const setA = tokenizeArabic(a);
  const setB = tokenizeArabic(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}
