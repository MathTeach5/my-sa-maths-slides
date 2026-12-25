# النسخة الكاملة من المستودع — MathTeach5/my-sa-maths-slides

هذا الـzip يحتوي على **المستودع كاملًا جاهزًا للنشر على GitHub Pages**:

| المجلد/الملف | الوصف |
| --- | --- |
| `index.html` + `_next/` + `lesson/` + `data/` + `404.html` … | الموقع الثابت المُصدَّر (يوضع في جذر المستودع كما هو) |
| `design-system.css` | نظام التصميم الرسمي للشرائح (جذر المستودع) |
| `رياضيات/` `قدرات/` `تحصيلي/` + `LICENSE` + `README.md` | محتوى الـvault — والشرائح الـ27 المولّدة **مدمجة أصلًا** داخل `رياضيات/…/م01_01_التهيئة/` مع `index.json` محدّث (لا حاجة لمجلد content-to-add). **ملفات PDF غير مضمنة** (موجودة أصلًا في المستودع ~188MB) — فك الضغط فوق المستودع يُبقيها كما هي |
| `AGENT/` | دليل الوكلاء: SPECS / RULES / SLIDE_SPECS / SLIDE_RULES / بروتوكول المشغّل / قالب الشريحة |
| `DEPLOY-README.md` | هذا الملف |

## خطوات النشر

1. فك الضغط ووضع كل المحتويات في **جذر المستودع** (استبدال الموجود).
2. Settings → Pages → Source: **Deploy from a branch** → Branch: `main` / `(root)` → Save.
3. بعد دقيقة أو دقيقتين: `https://mathteach5.github.io/my-sa-maths-slides/`

## نطاق عمل الوكلاء (مهم)

الوكيل الذكي **لا يعدّل أي ملف في الموقع** (`_next/`، `lesson/`، `index.html`،
`data/`). عمله الوحيد: **توليد وتعديل ملفات شرائح HTML** داخل مجلد الدرس +
تسجيلها في `index.json` الخاص بالدرس، وفق `AGENT/SLIDE_SPECS.md` و
`AGENT/SLIDE_RULES.md` و`AGENT/protocols/slide-protocol.md`. إعادة بناء
الموقع الثابت تتم لاحقًا بواسطة المالك.
