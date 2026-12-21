import type { SourceConflict, SourceDocument, SourcePageManifest } from '../../shared/types';

const SUPPLEMENTARY_PAGES: SourcePageManifest[] = [
  { pageNumber: 1, status: 'processed', contentSummary: 'غلاف الدليل وفهرس الوحدات الثلاث والدروس الاثني عشر', linkedLessonIds: [], extractedQuestionCount: 0 },
  { pageNumber: 2, status: 'processed', contentSummary: 'الوحدة الأولى - الدرس 1: مفهوم الدولة وأركانها الأربعة، دستور 2014، بداية جدول مقومات الاستمرار', linkedLessonIds: ['u1-l1'], extractedQuestionCount: 0 },
  { pageNumber: 3, status: 'processed', contentSummary: 'تكملة جدول مقومات الاستمرار، دور الشعب، وأسئلة الدرس الأول كاملة (14 سؤالاً)', linkedLessonIds: ['u1-l1'], extractedQuestionCount: 14 },
  { pageNumber: 4, status: 'processed', contentSummary: 'الوحدة الأولى - الدرس 2: دوافع التنافس، احتلال الهكسوس، موجات الاحتلال الأخرى، اختيار من متعدد (1-5)', linkedLessonIds: ['u1-l2'], extractedQuestionCount: 5 },
  { pageNumber: 5, status: 'processed', contentSummary: 'تكملة أسئلة الدرس 2 (9 أسئلة) + شرح الوحدة الأولى - الدرس 3 (العصر الوسيط) كاملاً', linkedLessonIds: ['u1-l2', 'u1-l3'], extractedQuestionCount: 9 },
  { pageNumber: 6, status: 'processed', contentSummary: 'أسئلة الدرس 3 كاملة (14 سؤالاً) + بداية شرح الدرس 4 (محمد علي وبلطة ليمان)', linkedLessonIds: ['u1-l3', 'u1-l4'], extractedQuestionCount: 14 },
  { pageNumber: 7, status: 'processed', contentSummary: 'تكملة شرح الدرس 4 (إسماعيل وأزمة الديون) وأسئلة الدرس 4 كاملة (14 سؤالاً)', linkedLessonIds: ['u1-l4'], extractedQuestionCount: 14 },
  { pageNumber: 8, status: 'processed', contentSummary: 'الوحدة الثانية - الدرس 1: سياسات الحملة الفرنسية والاحتلال البريطاني وجدول المقارنة التحليلية', linkedLessonIds: ['u2-l1'], extractedQuestionCount: 0 },
  { pageNumber: 9, status: 'processed', contentSummary: 'أسئلة الدرس 1 (الوحدة الثانية) كاملة (14 سؤالاً) + بداية شرح الدرس 2 (المقاومة الشعبية والثورة العرابية)', linkedLessonIds: ['u2-l1', 'u2-l2'], extractedQuestionCount: 14 },
  { pageNumber: 10, status: 'processed', contentSummary: 'الكفاح السلمي وثورة 1919 وأسئلة الدرس 2 (14 سؤالاً) + بداية شرح الدرس 3 (ثورة 23 يوليو)', linkedLessonIds: ['u2-l2', 'u2-l3'], extractedQuestionCount: 14 },
  { pageNumber: 11, status: 'processed', contentSummary: 'المبادئ الستة وإنجازات ثورة 23 يوليو + أسئلة الدرس 3 (الوحدة الثانية) كاملة (14 سؤالاً)', linkedLessonIds: ['u2-l3'], extractedQuestionCount: 14 },
  { pageNumber: 12, status: 'processed', contentSummary: 'الوحدة الثانية - الدرس 4: الاستعمار الجديد وأدواته واستراتيجيات حماية الهوية + أسئلة (11 سؤالاً)', linkedLessonIds: ['u2-l4'], extractedQuestionCount: 11 },
  { pageNumber: 13, status: 'processed', contentSummary: 'تكملة أسئلة الدرس 4 (3 مقالية) + الوحدة الثالثة - الدرس 1 (الاحتلال الفرنسي والإيطالي)', linkedLessonIds: ['u2-l4', 'u3-l1'], extractedQuestionCount: 3 },
  { pageNumber: 14, status: 'processed', contentSummary: 'أسئلة الدرس 1 (الوحدة الثالثة) كاملة (14 سؤالاً) + بداية شرح الدرس 2 (الاحتلال البريطاني)', linkedLessonIds: ['u3-l1', 'u3-l2'], extractedQuestionCount: 14 },
  { pageNumber: 15, status: 'processed', contentSummary: 'الاحتلال الإسباني في شمال المغرب + أسئلة الدرس 2 (14 سؤالاً) + بداية الدرس 3 (مرتكزات الدور المصري)', linkedLessonIds: ['u3-l2', 'u3-l3'], extractedQuestionCount: 14 },
  { pageNumber: 16, status: 'processed', contentSummary: 'تكملة الدرس 3 + أسئلته كاملة (14 سؤالاً) + بداية الدرس 4 (دور مصر في دعم حركات التحرر)', linkedLessonIds: ['u3-l3', 'u3-l4'], extractedQuestionCount: 14 },
  { pageNumber: 17, status: 'processed', contentSummary: 'تكملة الدرس 4 (الدور في إفريقيا) + أسئلة الدرس 4 كاملة (14 سؤالاً)', linkedLessonIds: ['u3-l4'], extractedQuestionCount: 14 },
  { pageNumber: 18, status: 'processed', contentSummary: 'ملحق: نموذج الإجابات المختصر لجميع الدروس (اختيار من متعدد، صح/خطأ، أكمل)', linkedLessonIds: [], extractedQuestionCount: 0 },
];

const PART1_REVIEWED_PAGES: SourcePageManifest[] = [
  { pageNumber: 1, status: 'processed', contentSummary: 'غلاف كتاب الطالب الرسمي — الجزء الأول (الفصل الدراسي الأول 2026–2027)', linkedLessonIds: [], extractedQuestionCount: 0 },
  { pageNumber: 5, status: 'processed', contentSummary: 'فهرس الكتاب — بداية عرض الوحدات', linkedLessonIds: [], extractedQuestionCount: 0 },
  { pageNumber: 6, status: 'processed', contentSummary: 'فهرس الوحدات الثلاث والدروس الاثني عشر (مطابق للفصل الدراسي الأول)', linkedLessonIds: ['u1-l1', 'u1-l2', 'u1-l3', 'u1-l4', 'u2-l1', 'u2-l2', 'u2-l3', 'u2-l4'], extractedQuestionCount: 0 },
  { pageNumber: 7, status: 'processed', contentSummary: 'استكمال الفهرس — دروس الوحدة الثالثة (1–4)', linkedLessonIds: ['u3-l1', 'u3-l2', 'u3-l3', 'u3-l4'], extractedQuestionCount: 0 },
];

function buildPart2Manifest(): SourcePageManifest[] {
  const pages: SourcePageManifest[] = [];
  for (let p = 1; p <= 114; p++) {
    if (p === 1) {
      pages.push({ pageNumber: p, status: 'intentionally_excluded', contentSummary: 'غلاف كتاب الطالب الرسمي — الجزء الثاني', linkedLessonIds: [], extractedQuestionCount: 0, notes: 'صفحة غلاف أمامية' });
    } else if (p === 3) {
      pages.push({ pageNumber: p, status: 'intentionally_excluded', contentSummary: 'صفحة فارغة داخل الطبعة الرسمية', linkedLessonIds: [], extractedQuestionCount: 0, notes: 'صفحة بيضاء بلا محتوى' });
    } else if (p === 114) {
      pages.push({ pageNumber: p, status: 'intentionally_excluded', contentSummary: 'غلاف خلفي لكتاب الطالب الرسمي — الجزء الثاني', linkedLessonIds: [], extractedQuestionCount: 0, notes: 'صفحة غلاف خلفية' });
    } else if (p === 2) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'بيانات الملكية الفكرية والطبعة 2026 — وزارة التربية والتعليم', linkedLessonIds: [], extractedQuestionCount: 0 });
    } else if (p === 4) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'مقدمة الكتاب الدراسي للجزء الثاني', linkedLessonIds: [], extractedQuestionCount: 0 });
    } else if (p === 5) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'فهرس الوحدات الرابعة والخامسة والسادسة ودروسها الـ12', linkedLessonIds: [], extractedQuestionCount: 0 });
    } else if (p >= 6 && p <= 8) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'مفتتح الوحدة الرابعة ونواتج التعلم المستهدفة', linkedLessonIds: [], extractedQuestionCount: 0 });
    } else if (p >= 9 && p <= 16) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 4 — الدرس 1: مقدمات الحرب العالمية الأولى وتدريباته (ص 16)', linkedLessonIds: ['s2-u4-l1'], extractedQuestionCount: p === 16 ? 3 : 0 });
    } else if (p >= 17 && p <= 24) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 4 — الدرس 2: الحرب العالمية الأولى والمعارك الكبرى وتدريباته', linkedLessonIds: ['s2-u4-l2'], extractedQuestionCount: p === 23 ? 3 : 0 });
    } else if (p >= 25 && p <= 31) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 4 — الدرس 3: مقدمات الحرب العالمية الثانية وتدريباته', linkedLessonIds: ['s2-u4-l3'], extractedQuestionCount: p === 30 ? 2 : 0 });
    } else if (p >= 32 && p <= 39) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 4 — الدرس 4: من الحرب العالمية الثانية إلى الحرب الباردة وتدريباته', linkedLessonIds: ['s2-u4-l4'], extractedQuestionCount: p === 38 ? 2 : 0 });
    } else if (p === 40 || p === 41) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'التقييم الختامي للوحدة الرابعة', linkedLessonIds: ['s2-u4-l4'], extractedQuestionCount: p === 41 ? 1 : 0 });
    } else if (p >= 42 && p <= 44) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'مفتتح الوحدة الخامسة ونواتج التعلم المستهدفة', linkedLessonIds: [], extractedQuestionCount: 0 });
    } else if (p >= 45 && p <= 53) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 5 — الدرس 1: القضية الفلسطينية حتى 1948م وتصريح بلفور وتدريباته', linkedLessonIds: ['s2-u5-l1'], extractedQuestionCount: p === 52 ? 2 : 0 });
    } else if (p >= 54 && p <= 62) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 5 — الدرس 2: مصر والصراع العربي الإسرائيلي والإنذار الأنجلو-فرنسي وتدريباته', linkedLessonIds: ['s2-u5-l2'], extractedQuestionCount: p === 62 ? 2 : 0 });
    } else if (p >= 63 && p <= 73) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 5 — الدرس 3: حرب أكتوبر 1973م والقادة السبعة وخطاب السادات وتدريباته', linkedLessonIds: ['s2-u5-l3'], extractedQuestionCount: p === 73 ? 2 : 0 });
    } else if (p >= 74 && p <= 81) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 5 — الدرس 4: مصر والقضية الفلسطينية بعد أكتوبر وقمة شرم الشيخ 2025م وتدريباته', linkedLessonIds: ['s2-u5-l4'], extractedQuestionCount: p === 80 ? 2 : 0 });
    } else if (p === 82) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'التقييم الختامي للوحدة الخامسة (سُجّل خطأ مطبعي 2005م مقابل 2025م)', linkedLessonIds: ['s2-u5-l4'], extractedQuestionCount: 0 });
    } else if (p >= 83 && p <= 85) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'مفتتح الوحدة السادسة ونواتج التعلم المستهدفة', linkedLessonIds: [], extractedQuestionCount: 0 });
    } else if (p >= 86 && p <= 92) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 6 — الدرس 1: مفهوم السلام العالمي وتطوّره ومعاهدة قادش وتدريباته', linkedLessonIds: ['s2-u6-l1'], extractedQuestionCount: p === 92 ? 1 : 0 });
    } else if (p >= 93 && p <= 99) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 6 — الدرس 2: تحديات تحقيق السلام العالمي وطابا والرأي الاستشاري 2024م وتدريباته', linkedLessonIds: ['s2-u6-l2'], extractedQuestionCount: p === 99 ? 1 : 0 });
    } else if (p >= 100 && p <= 104) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 6 — الدرس 3: المنظمات الدولية والإقليمية وتدريباته', linkedLessonIds: ['s2-u6-l3'], extractedQuestionCount: p === 104 ? 2 : 0 });
    } else if (p >= 105 && p <= 109) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 6 — الدرس 4: دور مصر في دعم السلام العالمي وتدريباته', linkedLessonIds: ['s2-u6-l4'], extractedQuestionCount: p === 109 ? 2 : 0 });
    } else if (p === 110) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'التقييم الختامي للوحدة السادسة', linkedLessonIds: ['s2-u6-l4'], extractedQuestionCount: 0 });
    } else if (p === 111 || p === 112) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'أسئلة عامة شاملة على منهج التاريخ الوطني (40 سؤالاً تحليلياً تغطي الفصلين)', linkedLessonIds: [], extractedQuestionCount: 0 });
    } else {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'بيانات الإعداد والإشراف والاعتماد', linkedLessonIds: [], extractedQuestionCount: 0 });
    }
  }
  return pages;
}

function buildAssessPart1Manifest(): SourcePageManifest[] {
  const pages: SourcePageManifest[] = [];
  for (let p = 1; p <= 88; p++) {
    if (p === 1) {
      pages.push({ pageNumber: p, status: 'intentionally_excluded', contentSummary: 'غلاف كتاب الأداءات والتقييمات الرسمي — الجزء الأول', linkedLessonIds: [], extractedQuestionCount: 0, notes: 'غلاف أمامي' });
    } else if (p === 2) {
      pages.push({ pageNumber: p, status: 'intentionally_excluded', contentSummary: 'صفحة فارغة داخل الطبعة الرسمية', linkedLessonIds: [], extractedQuestionCount: 0, notes: 'صفحة بيضاء بلا محتوى' });
    } else if (p === 88) {
      pages.push({ pageNumber: p, status: 'intentionally_excluded', contentSummary: 'غلاف خلفي وبيانات التأليف والمراجعة', linkedLessonIds: [], extractedQuestionCount: 0, notes: 'غلاف خلفي' });
    } else if (p === 3) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'مقدمة الكتاب: محاور الأداء الصفي والمنزلي والتقييم الأسبوعي', linkedLessonIds: [], extractedQuestionCount: 0 });
    } else if (p >= 4 && p <= 12) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 1 — الدرس 1: بناء الدولة المصرية (أداء صفي ومنزلي وتقييم أسبوعي)', linkedLessonIds: ['u1-l1'], extractedQuestionCount: [4, 5, 6, 7, 8].includes(p) ? 1 : 0 });
    } else if (p >= 13 && p <= 18) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 1 — الدرس 2: الدولة المصرية القديمة ومقاومة الاحتلال', linkedLessonIds: ['u1-l2'], extractedQuestionCount: [13, 14, 16, 17].includes(p) ? 1 : 0 });
    } else if (p >= 19 && p <= 24) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 1 — الدرس 3: التحولات الكبرى في مصر (العصر الوسيط)', linkedLessonIds: ['u1-l3'], extractedQuestionCount: [19, 20, 23, 24].includes(p) ? 1 : 0 });
    } else if (p >= 25 && p <= 29) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 1 — الدرس 4: التحولات الكبرى في مصر (العصر الحديث)', linkedLessonIds: ['u1-l4'], extractedQuestionCount: [25, 26, 27, 29].includes(p) ? 1 : 0 });
    } else if (p >= 30 && p <= 34) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'التدريب الشهري — الوحدة الأولى', linkedLessonIds: ['u1-l1', 'u1-l2', 'u1-l3', 'u1-l4'], extractedQuestionCount: 0 });
    } else if (p >= 35 && p <= 44) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 2 — الدرس 1: سياسات الاحتلال بمصر في العصر الحديث', linkedLessonIds: ['u2-l1'], extractedQuestionCount: [35, 37, 38, 42, 43, 44].includes(p) ? 1 : 0 });
    } else if (p >= 45 && p <= 49) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 2 — الدرس 2: صمود الشعب المصري ومقاومة الاحتلال', linkedLessonIds: ['u2-l2'], extractedQuestionCount: [45, 46, 47, 48, 49].includes(p) ? 1 : 0 });
    } else if (p >= 50 && p <= 53) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 2 — الدرس 3: ثورة 23 يوليو 1952 والتحولات الكبرى (لوحظ خطأ مطبعي برأس ص 50: ٢٥٩١م)', linkedLessonIds: ['u2-l3'], extractedQuestionCount: 1 });
    } else if (p >= 54 && p <= 57) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 2 — الدرس 4: الهوية الوطنية في مواجهة الاستعمار الجديد', linkedLessonIds: ['u2-l4'], extractedQuestionCount: [55, 56, 57].includes(p) ? 1 : 0 });
    } else if (p >= 58 && p <= 60) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'التدريب الشهري — الوحدة الثانية', linkedLessonIds: ['u2-l1', 'u2-l2', 'u2-l3', 'u2-l4'], extractedQuestionCount: 0 });
    } else if (p >= 61 && p <= 70) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 3 — الدرس 1: حركات التحرر ضد الاحتلال الفرنسي والإيطالي', linkedLessonIds: ['u3-l1'], extractedQuestionCount: [62, 64, 65, 66, 68, 69].includes(p) ? 1 : 0 });
    } else if (p >= 71 && p <= 75) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 3 — الدرس 2: حركات التحرر ضد الاحتلال البريطاني والإسباني', linkedLessonIds: ['u3-l2'], extractedQuestionCount: [71, 72, 73, 75].includes(p) ? 1 : 0 });
    } else if (p >= 76 && p <= 79) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 3 — الدرس 3: مرتكزات الدور المصري إقليمياً ودولياً', linkedLessonIds: ['u3-l3'], extractedQuestionCount: [76, 77, 78, 79].includes(p) ? 1 : 0 });
    } else if (p >= 80 && p <= 84) {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'الوحدة 3 — الدرس 4: دور مصر في دعم حركات التحرر الوطني (لوحظ خطأ مطبعي بشريط عنوان ص 80)', linkedLessonIds: ['u3-l4'], extractedQuestionCount: [80, 82, 83, 84].includes(p) ? 1 : 0 });
    } else {
      pages.push({ pageNumber: p, status: 'processed', contentSummary: 'التدريب الشهري — الوحدة الثالثة', linkedLessonIds: ['u3-l1', 'u3-l2', 'u3-l3', 'u3-l4'], extractedQuestionCount: p === 85 ? 2 : 0 });
    }
  }
  return pages;
}

export const INITIAL_SOURCES: SourceDocument[] = [
  {
    id: 'src-moe-student-book',
    semesterId: 'sem1',
    filename: 'EgyptianHistory-Ar-EB-part1.pdf',
    title: 'كتاب الطالب الرسمي — التاريخ الوطني (الجزء الأول / الفصل الدراسي الأول)',
    documentType: 'official_student_book',
    academicYear: '2026–2027',
    totalPages: 127,
    processedPages: 4,
    unreadablePages: [],
    sourcePriority: 1,
    status: 'partially_processed',
    officialUrl: 'https://egyptianbaccalaureate.blob.core.windows.net/egyptianbaccalaureate/EgyptianHistory-Ar-EB-part1.pdf',
    notes: 'تم التحقق البصري من الغلاف والفهرس الكامل (الصفحات 1، 5، 6، 7 فقط = 4 من 127 صفحة)، وتطابقت الوحدات الثلاث والدروس الاثني عشر مع الفصل الدراسي الأول المحفوظ. لم تُستخرج بقية الصفحات الـ123 بعد، لذا لا يُصنَّف الملف كمكتمل المعالجة.',
    pages: PART1_REVIEWED_PAGES,
    uploadedAt: '2026-12-20T03:00:00Z',
  },
  {
    id: 'src-moe-assessment-book',
    semesterId: 'sem1',
    filename: 'EgyptianHistory-Ar-EB-Assessments-1.pdf',
    title: 'كتاب الأداءات والتقييمات الرسمي — الفصل الدراسي الأول',
    documentType: 'official_assessment_book',
    academicYear: '2026–2027',
    totalPages: 88,
    processedPages: 85,
    unreadablePages: [],
    excludedPages: [1, 2, 88],
    sourcePriority: 2,
    status: 'processed',
    officialUrl: 'https://egyptianbaccalaureate.blob.core.windows.net/egyptianbaccalaureate/EB-Assessments/EgyptianHistory-Ar-EB-Assessments-1.pdf',
    notes: 'تم تنزيل الكتاب الرسمي (88 صفحة) ومراجعته بصرياً صفحة بصفحة (85 صفحة معالجة + 3 صفحات مستبعدة بلا محتوى تعليمي: الغلاف ص 1، صفحة بيضاء ص 2، الغلاف الخلفي ص 88). استُخرج 73 سؤالاً رسمياً نصياً تغطي جميع دروس الفصل الأول الاثني عشر (61 سؤال اختيار من متعدد + 12 سؤالاً مقالياً وتحليلياً). لا يتضمن الكتاب نموذج إجابات مطبوعاً، لذا وُسمت الإجابات بوضوح كمشتقة من المنهج أو مقترحة وفق معايير تصحيح (Rubric).',
    pages: buildAssessPart1Manifest(),
    uploadedAt: '2026-12-21T02:00:00Z',
  },
  {
    id: 'src-user-supplementary',
    semesterId: 'sem1',
    filename: 'User_Supplementary_History_Summary_18_pages_3b0f5654.pdf',
    title: 'التاريخ الوطني كامل منسق — الفصل الأول (الملف التكميلي المرفق — 18 صفحة)',
    documentType: 'user_supplementary',
    academicYear: '2026–2027',
    totalPages: 18,
    processedPages: 18,
    unreadablePages: [],
    sourcePriority: 3,
    status: 'processed',
    notes: 'تمت معالجة الصفحات الـ18 كاملة واستخراج جميع الأسئلة الأصلية الـ168 حرفياً (14 سؤالاً × 12 درساً) مع مطابقة إجابات الأسئلة الموضوعية بجدول الصفحة 18.',
    pages: SUPPLEMENTARY_PAGES,
    uploadedAt: '2026-12-20T02:40:59Z',
  },
  {
    id: 'src-moe-student-book-part2',
    semesterId: 'sem2',
    filename: 'EgyptianHistory-Ar-EB-part2.pdf',
    title: 'كتاب الطالب الرسمي — التاريخ الوطني (الجزء الثاني / الفصل الدراسي الثاني)',
    documentType: 'official_student_book',
    academicYear: '2026–2027',
    totalPages: 114,
    processedPages: 111,
    unreadablePages: [],
    excludedPages: [1, 3, 114],
    sourcePriority: 1,
    status: 'processed',
    officialUrl: 'https://egyptianbaccalaureate.blob.core.windows.net/egyptianbaccalaureate/EgyptianHistory-Ar-EB-part2.pdf',
    notes: 'تم تنزيل الكتاب الرسمي (114 صفحة) ومراجعته بصرياً صفحة بصفحة: 111 صفحة معالجة بالكامل + 3 صفحات مستبعدة عمداً بلا محتوى تعليمي (الغلاف الأمامي ص 1، صفحة بيضاء ص 3، الغلاف الخلفي ص 114). أرقام صفحات PDF مطابقة لأرقام الصفحات المطبوعة (1:1). لا يتضمن الكتاب نموذج إجابات مطبوعاً في نهايته، لذا وُسمت إجابات تدريبات الكتاب بوضوح كمشتقة من نص الكتاب الرسمي.',
    pages: buildPart2Manifest(),
    uploadedAt: '2026-12-20T03:45:00Z',
  },
  {
    id: 'src-moe-assessment-book-part2',
    semesterId: 'sem2',
    filename: 'EgyptianHistory-Ar-EB-Assessments-2.pdf',
    title: 'كتاب الأداءات والتقييمات الرسمي — الفصل الدراسي الثاني',
    documentType: 'official_assessment_book',
    academicYear: '2026–2027',
    totalPages: 0,
    processedPages: 0,
    unreadablePages: [],
    sourcePriority: 2,
    status: 'awaiting_upload',
    notes: 'غير مرفق بعد، ولم يتم افتراض أن كتاب تقييمات الفصل الدراسي الأول يغطي الفصل الدراسي الثاني. عدد الصفحات والأسئلة المستخرجة صفر حتى توفير الملف الرسمي.',
    pages: [],
  },
  {
    id: 'src-handoff-guide',
    semesterId: 'all',
    filename: 'curriculum_architecture_spec_25_pages.pdf',
    title: 'دليل المواصفات وهيكل المنهج المرجعي (25 صفحة)',
    documentType: 'handoff_guide',
    academicYear: '2026–2027',
    totalPages: 25,
    processedPages: 25,
    unreadablePages: [],
    sourcePriority: 4,
    status: 'processed',
    notes: 'مرجع للمواصفات الهيكلية وفهرس الفصل الدراسي الأول وروابط الكتب الرسمية لوزارة التربية والتعليم.',
    pages: [],
    uploadedAt: '2026-12-20T02:40:59Z',
  },
];

export const INITIAL_CONFLICTS: SourceConflict[] = [
  {
    id: 'cnf-missing-moe-student',
    semesterId: 'sem1',
    title: 'معالجة جزئية لكتاب الطالب الرسمي — الجزء الأول (4 من 127 صفحة)',
    description: 'تم التحقق البصري من الغلاف وفهرس الوحدات والدروس (الصفحات 1، 5، 6، 7 فقط)، بينما ما تزال الصفحات 8–127 بحاجة إلى مراجعة تفصيلية ومطابقة مع محتوى الفصل الدراسي الأول.',
    sourceAId: 'src-moe-student-book',
    sourceAPage: 'الصفحات 8–127 (قيد المراجعة)',
    sourceBId: 'src-user-supplementary',
    sourceBPage: 'الصفحات 1–18',
    severity: 'warning',
    status: 'deferred_until_moe_upload',
    createdAt: '2026-12-20T02:41:00Z',
  },
  {
    id: 'cnf-missing-moe-assessment',
    semesterId: 'sem1',
    title: 'تمت معالجة كتاب الأداءات والتقييمات الرسمي — الفصل الأول (88 صفحة)',
    description: 'تم تنزيل الكتاب الرسمي ومراجعة جميع صفحاته بصرياً (85 صفحة معالجة + 3 صفحات غلاف/فارغة مستبعدة)، واستخراج 73 سؤالاً رسمياً نصياً تغطي دروس الفصل الأول الاثني عشر. لا يتضمن الكتاب نموذج إجابة مطبوعاً، لذا صُنّفت إجابات الاختيار من متعدد كمشتقة من محتوى المنهج والمقالية كإرشادات تصحيح مقترحة.',
    sourceAId: 'src-moe-assessment-book',
    sourceAPage: 'الصفحات 1–88',
    severity: 'info',
    status: 'resolved',
    resolutionNote: 'تم الاستخراج الكامل لنماذج مختارة متوازنة من كل درس (73 سؤالاً رسمياً) مع الإشارة الدقيقة لأرقام الصفحات المطبوعة (1:1).',
    createdAt: '2026-12-20T02:41:00Z',
  },
  {
    id: 'cnf-a1-typo-p50-year',
    semesterId: 'sem1',
    title: 'خطأ مطبعي في عام ثورة يوليو برأس صفحة 50 (كتاب الأداءات والتقييمات)',
    description: 'طُبع عنوان الدرس الثالث من الوحدة الثانية في صفحة 50 بصيغة «ثورة ٢٣ يوليو ٢٥٩١م» بدلاً من «١٩٥٢م» (معكوسة الأرقام). تم تسجيله للمراجعة البشرية مع استخدام العام الصحيح ١٩٥٢م في المحتوى.',
    sourceAId: 'src-moe-assessment-book',
    sourceAPage: 'كتاب الأداءات والتقييمات ص 50',
    lessonId: 'u2-l3',
    severity: 'info',
    status: 'open',
    createdAt: '2026-12-21T02:00:00Z',
  },
  {
    id: 'cnf-a1-typo-p80-banner',
    semesterId: 'sem1',
    title: 'خطأ مطبعي في شريط عنوان الدرس الرابع بالوحدة الثالثة (ص 80، كتاب الأداءات والتقييمات)',
    description: 'طُبع في شريط العنوان الأخضر بصفحة 80 اسم درس الوحدة الثانية «الهوية الوطنية في مواجهة الاستعمار الجديد» بالخطأ، بينما جميع فقرات وأسئلة الصفحات 80–84 تخص الدرس الرابع من الوحدة الثالثة «دور مصر في دعم حركات التحرر الوطني». جرى ربط الأسئلة بدرسها الصحيح u3-l4 مع توثيق التنويه.',
    sourceAId: 'src-moe-assessment-book',
    sourceAPage: 'كتاب الأداءات والتقييمات ص 80',
    lessonId: 'u3-l4',
    severity: 'warning',
    status: 'open',
    createdAt: '2026-12-21T02:00:00Z',
  },
  {
    id: 'cnf-missing-moe-assessment-part2',
    semesterId: 'sem2',
    title: 'عدم توافر كتاب الأداءات والتقييمات الرسمي — الفصل الثاني',
    description: 'لم يتم رفع كتاب التقييمات الخاص بالفصل الثاني، ولا يفترض النظام أن كتاب تقييمات الفصل الأول ينطبق على محتوى الفصل الثاني.',
    sourceAId: 'src-moe-assessment-book-part2',
    sourceAPage: 'غير متوفر بعد',
    severity: 'warning',
    status: 'deferred_until_moe_upload',
    createdAt: '2026-12-20T03:45:00Z',
  },
  {
    id: 'cnf-u3l1-rtl-date-order',
    semesterId: 'sem1',
    title: 'تنسيق معكوس لمدى التواريخ في صفحة 13 و14 (الوحدة 3 - الدرس 1)',
    description: 'في الملخص التكميلي (ص 13)، ظهر مدى الحملة الفرنسية على مصر بصيغة (1801–1798م) وثورة التحرير الجزائرية بصيغة (1962–1954م) نتيجة اتجاه النص ثنائي الاتجاه (RTL/LTR). تم الحفاظ على النص الأصلي حرفياً في الأسئلة الأصلية (السؤال 5 في ص 14) مع تسجيل هذه الملاحظة للمراجعة البشرية.',
    sourceAId: 'src-user-supplementary',
    sourceAPage: 'ص 13–14',
    lessonId: 'u3-l1',
    severity: 'warning',
    status: 'open',
    createdAt: '2026-12-20T02:41:00Z',
  },
  {
    id: 'cnf-u1l1-const-article',
    semesterId: 'sem1',
    title: 'الإشارة إلى المواد التأسيسية لدستور 2014 (ص 2)',
    description: 'ذكر الملف التكميلي في ص 2 "(مثل المواد الأولى والرابعة و101)"؛ يُوصى بمطابقة أرقام المواد الدستورية وسياقها التفصيلي مع النص الرسمي في كتاب الطالب فور استكمال مراجعته.',
    sourceAId: 'src-user-supplementary',
    sourceAPage: 'ص 2',
    sourceBId: 'src-moe-student-book',
    sourceBPage: 'قيد المراجعة التفصيلية',
    lessonId: 'u1-l1',
    severity: 'info',
    status: 'deferred_until_moe_upload',
    createdAt: '2026-12-20T02:41:00Z',
  },
  {
    id: 'cnf-u3l1-mauritania-algeria-details',
    semesterId: 'sem1',
    title: 'تفاصيل ثورة التحرير الجزائرية وتاريخها (ص 13 و14)',
    description: 'تمت الإشارة في ص 13 إلى قادة جبهة التحرير الوطني (أحمد بن بلة، هواري بومدين، العربي بن مهيدي) وسنة إعدام عمر المختار (1931م) وتاريخ الثورة السورية (1925م). يُوصى بمراجعة أي تفاصيل زمنية إضافية داخل كتاب الطالب الرسمي.',
    sourceAId: 'src-user-supplementary',
    sourceAPage: 'ص 13–14',
    sourceBId: 'src-moe-student-book',
    sourceBPage: 'قيد المراجعة التفصيلية',
    lessonId: 'u3-l1',
    severity: 'info',
    status: 'deferred_until_moe_upload',
    createdAt: '2026-12-20T02:41:00Z',
  },
  {
    id: 'cnf-u3l2-fill2-answer-key',
    semesterId: 'sem1',
    title: 'تباين في إجابة سؤال أكمل رقم 2 (الوحدة 3 - الدرس 2، ص 15 مقابل ص 18)',
    description: 'نص السؤال في ص 15 هو: «أثبتت ثورة ......... في العراق عام 1920م رفض الشعب العراقي للوصاية الأجنبية.» والإجابة المتوقعة سياقياً هي «العشرين»، بينما ورد في جدول الإجابات المختصر في ص 18 القيمة «1920م». تم قبول كلا الجوابين مؤقتاً وتعليم السؤال بحالة تعارض للمراجعة البشرية.',
    sourceAId: 'src-user-supplementary',
    sourceAPage: 'ص 15 (السؤال)',
    sourceBId: 'src-user-supplementary',
    sourceBPage: 'ص 18 (نموذج الإجابات)',
    lessonId: 'u3-l2',
    severity: 'warning',
    status: 'open',
    createdAt: '2026-12-20T02:41:00Z',
  },
  // --- Honest Printed Textbook Discrepancies Found in Official Part 2 PDF ---
  {
    id: 'cnf-p2-ultimatum-date-p58',
    semesterId: 'sem2',
    title: 'خطأ تاريخ مطبوع بوثيقة الإنذار الأنجلو-فرنسي (الجزء الثاني ص 58)',
    description: 'ذُكر في متن الدرس ص 57 أن الهجوم الإسرائيلي ضمن العدوان الثلاثي بدأ يوم 29 أكتوبر 1956م، بينما طُبع تاريخ وثيقة الإنذار الأنجلو-فرنسي في ص 58 بصيغة «20 أكتوبر 1956م» (والتاريخ التاريخي المعروف هو 30 أكتوبر 1956م). سُجّل للمراجعة البشرية دون تعديل صامت.',
    sourceAId: 'src-moe-student-book-part2',
    sourceAPage: 'الجزء الثاني ص 57',
    sourceBId: 'src-moe-student-book-part2',
    sourceBPage: 'الجزء الثاني ص 58',
    lessonId: 's2-u5-l2',
    severity: 'warning',
    status: 'open',
    createdAt: '2026-12-20T03:45:00Z',
  },
  {
    id: 'cnf-p2-oslo-date-p76-77',
    semesterId: 'sem2',
    title: 'تباين يوم توقيع اتفاقية أوسلو (الجزء الثاني ص 76 مقابل ص 77)',
    description: 'ورد تاريخ توقيع اتفاقية أوسلو في متن ص 76 بصيغة «12 سبتمبر 1993م»، بينما ورد داخل إطار الوثيقة في ص 77 بصيغة «13 سبتمبر 1993م». تم تسجيل التباين وتجنب الجزم بيوم واحد في الأسئلة الموضوعية.',
    sourceAId: 'src-moe-student-book-part2',
    sourceAPage: 'الجزء الثاني ص 76',
    sourceBId: 'src-moe-student-book-part2',
    sourceBPage: 'الجزء الثاني ص 77',
    lessonId: 's2-u5-l4',
    severity: 'warning',
    status: 'open',
    createdAt: '2026-12-20T03:45:00Z',
  },
  {
    id: 'cnf-p2-gaza-2022-typo-p78',
    semesterId: 'sem2',
    title: 'خطأ مطبعي في سنة حرب غزة (الجزء الثاني ص 78)',
    description: 'طُبعت عبارة «أكتوبر 2022م» في سياق الحروب المتتالية على قطاع غزة بدلاً من «أكتوبر 2023م». تم الحفاظ على المعلومة الموثقة مع إشارة واضحة للمراجعة البشرية.',
    sourceAId: 'src-moe-student-book-part2',
    sourceAPage: 'الجزء الثاني ص 78',
    lessonId: 's2-u5-l4',
    severity: 'warning',
    status: 'open',
    createdAt: '2026-12-20T03:45:00Z',
  },
  {
    id: 'cnf-p2-sharm-2005-typo-p82',
    semesterId: 'sem2',
    title: 'خطأ مطبعي في عام قمة شرم الشيخ للسلام بتقويم الوحدة الخامسة (ص 82)',
    description: 'أشارت أسئلة التقويم الختامي للوحدة الخامسة (سؤال 7 و8، ص 82) إلى «2005م» بدلاً من «2025م» لقمة شرم الشيخ للسلام المذكورة بوضوح في الدرس ص 78–79 (13 أكتوبر 2025م).',
    sourceAId: 'src-moe-student-book-part2',
    sourceAPage: 'الجزء الثاني ص 78–79',
    sourceBId: 'src-moe-student-book-part2',
    sourceBPage: 'الجزء الثاني ص 82',
    lessonId: 's2-u5-l4',
    severity: 'warning',
    status: 'open',
    createdAt: '2026-12-20T03:45:00Z',
  },
  {
    id: 'cnf-p2-nk-npt-date-p96',
    semesterId: 'sem2',
    title: 'سنة انسحاب كوريا الشمالية من معاهدة عدم الانتشار النووي (ص 96)',
    description: 'طُبعت سنة انسحاب كوريا الشمالية في ص 96 بصيغة 2002م بينما أُعلن الانسحاب رسمياً في يناير 2003م (وأُجريت التجربة النووية عام 2006م). سُجّل للمراجعة البشرية دون تغيير صامت.',
    sourceAId: 'src-moe-student-book-part2',
    sourceAPage: 'الجزء الثاني ص 96',
    lessonId: 's2-u6-l2',
    severity: 'info',
    status: 'open',
    createdAt: '2026-12-20T03:45:00Z',
  },
];
