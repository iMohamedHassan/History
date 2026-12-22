import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  classifySectionPattern,
  extractInlineChain,
  formatArabicCount,
  splitBranchText,
} from './visualTransforms';

test('splitBranchText splits short Arabic labels before colon without dropping content', () => {
  const res = splitBranchText('السلطة التشريعية: مثل مجلس النواب وتختص بسن القوانين.');
  assert.equal(res.title, 'السلطة التشريعية');
  assert.equal(res.body, 'مثل مجلس النواب وتختص بسن القوانين.');
});

test('splitBranchText preserves text when there is no short prefix', () => {
  const text = 'استمرت الدولة المصرية عبر العصور بسبب تكامل المقومات.';
  const res = splitBranchText(text);
  assert.equal(res.title, null);
  assert.equal(res.body, text);
});

test('formatArabicCount handles singular, dual, 3-10 plural, and 11+', () => {
  assert.equal(formatArabicCount(1, 'محور رئيسي واحد', 'محوران رئيسيان', 'محاور رئيسية'), 'محور رئيسي واحد');
  assert.equal(formatArabicCount(2, 'محور رئيسي واحد', 'محوران رئيسيان', 'محاور رئيسية'), 'محوران رئيسيان');
  assert.equal(formatArabicCount(4, 'محور رئيسي واحد', 'محوران رئيسيان', 'محاور رئيسية'), '4 محاور رئيسية');
  assert.equal(formatArabicCount(12, 'محور رئيسي واحد', 'محوران رئيسيان', 'محاور رئيسية'), '12 محور رئيسي');
  assert.equal(formatArabicCount(45, 'سؤال واحد محلول', 'سؤالان محلولان', 'أسئلة محلولة'), '45 سؤال محلول');
  assert.equal(
    formatArabicCount(45, 'سؤال واحد محلول', 'سؤالان محلولان', 'أسئلة محلولة', 'سؤالاً محلولاً'),
    '45 سؤالاً محلولاً'
  );
});

test('extractInlineChain parses RTL arrow chains with optional label prefix', () => {
  const chain = extractInlineChain('التوسع الفرنسي: مصر (1798م) ← الجزائر (1830م) ← تونس (1881م).');
  assert.ok(chain);
  assert.equal(chain.prefix, 'التوسع الفرنسي');
  assert.deepEqual(chain.steps, ['مصر (1798م)', 'الجزائر (1830م)', 'تونس (1881م)']);
});

test('extractInlineChain returns null for normal prose without arrows', () => {
  assert.equal(extractInlineChain('نص عادي يشرح المفهوم التاريخي دون أسهم.'), null);
});

test('classifySectionPattern detects stages, contrast, checklist, and default branches', () => {
  assert.equal(
    classifySectionPattern({
      heading: 'مراحل حرب التحرير الوطنية',
      paragraphs: [],
      bullets: ['المرحلة الأولى: سقنن رع', 'المرحلة الثانية: كامس', 'المرحلة الثالثة: أحمس'],
    }),
    'stages'
  );

  assert.equal(
    classifySectionPattern({
      heading: 'مقارنة بين السياسة الفرنسية والبريطانية',
      paragraphs: [],
      bullets: ['فرنسا: قمع مباشر', 'بريطانيا: احتلال غير مباشر'],
    }),
    'contrast'
  );

  assert.equal(
    classifySectionPattern({
      heading: 'أركان الدولة الأربعة',
      paragraphs: [],
      bullets: ['الشعب', 'الإقليم', 'السلطة الحاكمة', 'السيادة'],
    }),
    'checklist'
  );

  assert.equal(
    classifySectionPattern({
      heading: 'ملخص تاريخي عام',
      paragraphs: ['فقرة تمهيدية.'],
    }),
    'branches'
  );
});
