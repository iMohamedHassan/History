import assert from 'node:assert/strict';
import test from 'node:test';
import { matchArabicAnswer, normalizeArabic, tokenJaccardSimilarity } from './arabic';

test('normalizeArabic strips diacritics, tatweel, punctuation, and normalizes hamza/digits', () => {
  assert.equal(normalizeArabic('الإِصْــــلاحُ الزِّراعِيّ!'), 'الاصلاح الزراعي');
  assert.equal(normalizeArabic('١٨٩٩م'), '1899م');
  assert.equal(normalizeArabic('أحمد  عرابي،'), 'احمد عرابي');
  assert.equal(normalizeArabic('القضائيّة'), 'القضائيه');
});

test('matchArabicAnswer accepts harmless spelling variations and approved alternatives', () => {
  assert.equal(matchArabicAnswer('الـقضائيه', 'القضائية', ['السلطة القضائية']).matched, true);
  assert.equal(matchArabicAnswer('1899', '1899م', ['1899']).matched, true);
  assert.equal(matchArabicAnswer('١٨٩٩', '1899م').matched, true);
  assert.equal(matchArabicAnswer('السلطه القضائيه', 'القضائية', ['السلطة القضائية']).matched, true);
  assert.equal(matchArabicAnswer('اكتيوم', 'أكتيوم').matched, true);
});

test('matchArabicAnswer rejects materially different dates or historical entities', () => {
  assert.equal(matchArabicAnswer('1906م', '1899م').matched, false);
  assert.equal(matchArabicAnswer('1906', '1899م').uncertain, false);
  assert.equal(matchArabicAnswer('1882', '1805').matched, false);
  assert.equal(matchArabicAnswer('التنفيذية', 'القضائية').matched, false);
  assert.equal(matchArabicAnswer('الكروم', 'الحبوب').matched, false);
});

test('tokenJaccardSimilarity flags near-duplicate Arabic prompts', () => {
  const s1 = 'ما الهدف الأساسي من معاهدة بلطة ليمان عام 1838م؟';
  const s2 = 'ما الهدف الأساسي لمعاهدة بلطة ليمان 1838م؟';
  const s3 = 'أين تقع عاصمة الهكسوس القديمة في شرق الدلتا؟';
  assert.ok(tokenJaccardSimilarity(s1, s2) > 0.75);
  assert.ok(tokenJaccardSimilarity(s1, s3) < 0.25);
});
