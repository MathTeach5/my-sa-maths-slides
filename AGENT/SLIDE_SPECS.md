# AGENT/SLIDE_SPECS.md — Collection Specification: «التهيئة»

> Content specification of the first slide collection. New collections must
> be specified in the same shape before generation. Rules of authorship live
> in `SLIDE_RULES.md`; the technical protocol in `protocols/slide-protocol.md`.

## Identity

- **Lesson:** التهيئة — الصف الأول المتوسط، الفصل الدراسي الأول، الفصل الأول:
  الجبر والدوال.
- **Source:** `book-riadiaat1g1.pdf` (owner-supplied).
- **Location:** `vault/رياضيات/الفصل الدراسي الاول/متوسط/الصف اول متوسط/م01_01_التهيئة/`
  — 27 slides `01_مقدمة.html … 27_المراجعة_الختامية.html`, registered in the
  lesson `index.json`.
- **Generator:** `scripts/build_slides.py` (+ post-passes) — regenerate,
  never hand-edit.

## Slide map (content contract — numbers exactly as the book)

| # | File | Content |
| --- | --- | --- |
| 1 | 01_مقدمة | «ماذا نتذكر من الرياضيات؟» — شبكة ٢×٢: الجمع/الطرح/الضرب/القسمة + ملاحظة الكسور العشرية |
| 2 | 02_مراجعة_الجمع | 5 خطوات + جدول قيمة مكانية (مثال 17.89 + 43.20 = 61.09) مع أسهم الحمل |
| 3 | 03_مثال_محلول_الجمع | 17.89 + 43.20 = 61.09 — حساب رأسي + شرح + إبراز الحمل |
| 4 | 04_مسألة_الجمع_1 | 16.5 + 89.3 = 105.8 — بلا أصفار مضافة، حمل إلى المئات |
| 5 | 05_مسألة_الجمع_2 | 32.45 + 7.9 (=7.90) = 40.35 — الصفر مطلوب، توافق المنازل الملوّنة |
| 6 | 06_مسألة_الجمع_3 | 6.39 + 54.25 = 60.64 — حمل متتابع، بلا صفر استهلالي |
| 7 | 07_مسألة_الجمع_4 | 2.6 + 10.8 = 13.4 — خط الأعداد + تحقق رأسي |
| 8 | 08_مسألة_الفواكه | مسألة لفظية (محمود: تفاح 9.5 + برتقال 12.9 = 22.4 ريال) — بطاقات + عملية + إجمالي |
| 9 | 09_مراجعة_الطرح | 4 خطوات + جدول (37.45 − 8.52) مع الاستلاف، بلا صفر استهلالي |
| 10 | 10_مثال_محلول_الطرح | 37.45 − 8.52 = 28.93 — محاذاة/استلاف/إتمام/تحقق |
| 11 | 11_مسألة_الطرح_6 | 24.6 − 13.3 = 11.3 — بلا أصفار مضافة |
| 12 | 12_مسألة_الطرح_7 | 9.1 − 6.6 = 2.5 — خط الأعداد (المسافة) + رأسي بالاستلاف |
| 13 | 13_مسألة_الطرح_8 | 30.55 − 2.86 = 27.69 — استلاف متتابع عبر الصفر (٥→٤، ١٤، ١٠→٩) |
| 14 | 14_مسألة_الطرح_9 | 17.4 − 11.2 = 6.2 — بطاقات → رأسي → بطاقة الفرق، بلا استلاف |
| 15 | 15_مراجعة_الضرب | 3 خطوات + نموذج المساحة (3.5 × 1.7 = 5.95) |
| 16 | 16_مثال_محلول_الضرب | 3.5 × 1.7: نواتج جزئية 245/350 → 595 → 5.95 (منزلتان) |
| 17 | 17_مسألة_الضرب_10 | 7.7 × 4 = 30.8 — أربع مجموعات متساوية |
| 18 | 18_مسألة_الضرب_11 | 3 × 9.8 = 29.4 — ثلاثة مستطيلات متساوية |
| 19 | 19_مسألة_الضرب_12 | 6.3 × 2.7 = 17.01 — نموذج مساحة + نواتج جزئية + منزلتان |
| 20 | 20_مسألة_الضرب_13 | 1.2 × 8.5 = 10.2 — نموذج مساحة (٨ كاملة + نصف) |
| 21 | 21_مراجعة_القسمة | 4 خطوات + لوحة تحريك الفاصلة (24.6 ÷ 2.5 → 246 ÷ 25) |
| 22 | 22_مثال_محلول_القسمة | 24.6 ÷ 2.5 = 9.84 — قسمة مطولة مرسومة كاملة |
| 23 | 23_مسألة_القسمة_14 | 37.49 ÷ 4.6 = 8.15 — تحويل + قسمة مطولة |
| 24 | 24_مسألة_القسمة_15 | 14.31 ÷ 2.7 = 5.3 — مساحة مستقلة لكل خطوة طرح |
| 25 | 25_مسألة_القسمة_16 | 6.16 ÷ 5.6 = 1.1 — خطوة بخطوة + لوحة تحقق (الحاصل × المقسوم عليه) |
| 26 | 26_مسألة_القسمة_17 | 11.15 ÷ 2.5 = 4.46 — قسمة مطولة كبيرة + صندوق تحريك الفاصلة |
| 27 | 27_المراجعة_الختامية | شبكة مراجعة ٢×٢ + قائمة المهارات + ختام «مستعدون للجبر والدوال» |

## QA contract (applies to every collection)

1. `scripts/qa_overflow.py`: 0 console errors, 0 overflow on all slides at
   the final step (1920×1080).
2. `scripts/verify_math.py` (or equivalent): every result/carry/borrow/
   partial product verified by code against the slide's stated operation.
3. Zero-policy check: no padded zeros except those SR1-4 allows.
4. Reveal-order check: at every step k, the drawing shows exactly what the
   step text k describes (screenshot walk of the step sequence).
5. `index.json` lists all filenames in play order.

---

## سجل المواصفات (append-only)

- **2026-12-26 (جلسة ٤)** — 27-slide collection created (v3 architecture,
  fully solved exercises).
- **2026-12-26 (جلسة ٥)** — arrowhead/number-size polish over all 27.
- **2026-12-26 (جلسة ٦)** — zero-policy enforced across 04/06/07/08/09/10/
  11/12/14; slide 13 borrow chain corrected; reveal order synchronized in
  04/05/06/10/11/12/13/14 and long divisions 22–26 (abox/verify cards moved
  to their result steps).
