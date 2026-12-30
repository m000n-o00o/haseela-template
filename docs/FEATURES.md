# الميزات الاختيارية والإعدادات

كل ميزة هنا اختيارية، ولا يظهر منها في الموقع إلا ما أُضيفت ملفاته. وفي المادة التجريبية `DEMO` (الإحصاء) مثال على معظمها. وتُشغَّل الأوامر كلها من المجلد الرئيسي للمستودع.

## حقول المواد في `data/courses.json`

على مستوى الملف:

| الحقل | المعنى |
|---|---|
| `utc_offset` | فرق التوقيت عن غرينتش، مثل `"+03:00"` |
| `celebrate` | رسالة تظهر مع ألعاب نارية قبل آخر اختبار نهائي، مثل `{"title": "...", "text": "..."}`. ولا تظهر دون هذا الحقل، وتحتاج إلى مادتين على الأقل لهما تاريخ اختبار. وللمعاينة: `index.html?celebrate=1` |

ولكل مادة:

| الحقل | المعنى |
|---|---|
| `code` | رمز قصير بالإنجليزية، وهو اسم مجلدها في `content/` و`work/`. مطلوب |
| `name` و`name_ar` | الاسم بالإنجليزية والعربية. مطلوبان |
| `id` | رقم المقرر في الجامعة |
| `color` | لون المادة، مثل `"#cfaaff"`. ويُختار لون فاتح لأن النص فوقه داكن |
| `art` | رسمة الغلاف: `book` أو `chart` أو `database` أو `network` أو `chip` أو `flow` أو `lock` أو `flask` أو `math` أو `code` |
| `exam` و`exam_end` | تاريخ الاختبار النهائي `"2027-05-20"`، ووقت انتهائه `"14:30"`. والقيمة `"+14"` في المادة التجريبية تعني بعد 14 يومًا من اليوم دائمًا |
| `complete` | القيمة `true` تخفي عبارة «بقية الشباتر تُضاف عند تجهيزها» |
| `comprehensive` و`formulas` | اسم ملف الملخص الشامل، واسم ملف المعادلات |
| `final_sim` | القيمة `true` تُظهر محاكي الفاينل |
| `question_sets` | مجموعات الأسئلة المستقلة |
| `exam_files` | ملفات الميد والكويزات للطباعة |
| `extra_files` | ملفات إضافية، ولكل منها `title` و`sub` و`file`. ويجمعها الحقل `extra_group` (`title` و`sub`) في صفحة واحدة |
| `summary_files` | بديل عن `comprehensive` إذا كان للمادة أكثر من ملخص. ويلزم معه `summary_group` (`title` و`sub`) |

وتُوضع كل ملفات المادة المذكورة هنا في `content/<المادة>/`.

## الشرح المختصر

1. يُنشأ الملف `data/study/<المادة>-<الفصل>.html`، ويُنسخ شكله من `data/study/DEMO-1.html`.
2. يُضاف رقم الفصل إلى `data/study/index.json`، مثل `{"DM": [1, 2]}`.

وأجزاؤه الجاهزة: `st-idea` الفكرة، و`st-table` جدول، و`st-flow` خطوات، و`st-clue` الكلمة في السؤال والإجابة، و`st-trap` تنبيه، و`st-recall` سؤال للتذكّر، و`st-q` سؤال سريع، ورقم إجابته الصحيحة في `data-a` ابتداءً من الصفر.

## التحديد على الشرائح

المطلوب نسخة PDF من الشرائح عليها التظليل:

```
python3 tools/tahdeed.py DEMO 1 examples/demo-slides-highlighted.pdf --star 4,5 --no-trim
```

تطابق الأداة كل صفحة مع شريحتها، وتكتب تقريرًا في `.build/` تُراجع منه المطابقة. والخيار `--star` يحدد أرقام الشرائح المهمة، و`--no-trim` للشرائح ذات الخلفية البيضاء. وبقية الخيارات في أول الملف. وبعد إعادة بناء الفصل يُشغَّل الأمر `python3 tools/tahdeed.py DEMO 1 --pdf-only` لتحديث ملف PDF.

## نسخة ثانية من الشرائح

إذا كان للفصل شرائح أخرى من شعبة ثانية، تُجهَّز في `.build/src/<المادة>/v2/`، وتُكتب ترجمتها في `work/<المادة>/v2/`، ثم:

```
VARIANT=v2 COURSE=DM node tools/build.js 1
python3 tools/site_content.py DM
```

ويظهر في تبويب السلايدات زر للتبديل بين النسختين. والقيمة `VARIANT=brief` بالطريقة نفسها لملخص يعطيه أستاذ المادة بدل الشرائح.

## محاكي الفاينل

تُكتب أسئلته في `work/<المادة>/final_sim.yaml`، ويمكن أن تكون له أكثر من نسخة (`v1` و`v2`)، والرسومات في `work/<المادة>/figs/`:

```
COURSE=DEMO node tools/final_sim.js
KIND=sim COURSE=DEMO node tools/exam_pdf.js
COURSE=DEMO node tools/final_sim.js
```

الأمر الثاني يُخرج ملفات الطباعة، والثالث يُظهر روابطها في الموقع. ثم تُضاف `"final_sim": true` إلى المادة.

## مجموعات الأسئلة وملفات الطباعة

مجموعة مستقلة عن أسئلة الفصول، ومصدرها `work/<المادة>/<الاسم>_questions.yaml`:

```
SET=practice1 COURSE=DEMO node tools/question_set.js
KIND=set SET=practice1 COURSE=DEMO node tools/exam_pdf.js
```

وللميد والكويزات تُجمع الأسئلة من الفصول بحسب `source`:

```
KIND=midterm COURSE=DEMO node tools/exam_pdf.js
KIND=quizzes COURSE=DEMO node tools/exam_pdf.js
```

ثم تُضاف إلى `question_sets` و`exam_files` كما في المادة التجريبية.

## الملخصات والملفات الشاملة

| الأمر | المصدر في `work/<المادة>/` | الناتج |
|---|---|---|
| `COURSE=DEMO node tools/tidy_summary.js 1` | `ch1_summary.md`، أو `tidy/ch1.md` إن وُجد | ملخص الفصل بالتنسيق المرتّب |
| `COURSE=DEMO node tools/comprehensive.js` | `comprehensive.md` | الملخص الشامل |
| `COURSE=DEMO node tools/formulas.js` | `tidy/formulas.md` | ملف المعادلات |
| `COURSE=DEMO node tools/comparisons.js` | `tidy/comparisons.md` | ملف المقارنات |

ويأخذ الملخص الشامل من كل فصل النص الأطول: ملخص الفصل نفسه أو ما كُتب عنه في `comprehensive.md`.

## الريلز

1. يُنسخ `reels/DEMO-ch01.html` باسم مثل `reels/DM-ch01.html`، ويُعدَّل نصه ورسومه.
2. يُضاف إلى `data/reels.json`.
3. الصوت اختياري، وطريقته في `tools/narration/README.md`.

وإذا كانت القائمة في `data/reels.json` فارغة اختفى تبويب الريلز.

## فيديوهات الشرح

تُرفع على Google Drive بصلاحية «أي شخص لديه الرابط»، ثم تُضاف إلى `data/videos.json`:

```
{"DM": {"1": [{"title": "الجزء الأول", "id": "<رقم الملف من رابطه>", "section": "<عنوان القسم بالإنجليزية>"}]}}
```

والحقل `section` اختياري، ويطابق عنوان قسم في الشرح المفصّل. والحقل `"tall": true` للفيديو الطولي.

## حذف المواد التجريبية

1. تُحذف أسطرها من `data/courses.json`.
2. تُحذف مجلداتها من `content/` و`work/`، ويبقى المجلد `work/_shared/`.
3. تُحذف ملفاتها من `data/study/` ما عدا `index.json`، ويصبح محتواه `{}`.
4. تُحذف مقاطعها من `reels/` ونصوصها من `tools/narration/text/`، ويصبح محتوى `data/reels.json` هو `{"reels": []}`.
