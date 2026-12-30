# حصيلة

حصيلة قالبٌ لموقع مذاكرة تفاعلي تبنيه الدفعة لنفسها، ويُستخدم طوال الفصل الدراسي: للمذاكرة أولًا بأول، وللاستعداد للاختبارات القصيرة والنصفية والنهائية. ويضم كل فصل في الموقع:
- ترجمة كل شريحة بجانب صورتها الأصلية.
- ملخصًا في صفحتين.
- شرحًا مفصلًا.
- عرضًا تفاعليًا.
- قاموسًا للمصطلحات.
- أسئلة اختيار من متعدد تُراجَع بالتكرار المتباعد.

والموقع ثابت، مبني بلغات HTML وCSS وJavaScript فقط، ويُنشر على GitHub Pages دون أي خطوة بناء. ويتضمن أيضًا بنكًا للأسئلة، ومخططًا للمذاكرة، ووضعًا داكنًا، ويعمل دون اتصال بالإنترنت في الصفحات التي فُتحت من قبل.

### الجديد في الإصدار 2

- **تصميم جديد:** لون ورسمة لكل مادة، وعدّ تنازلي لأقرب اختبار نهائي في الصفحة الأولى.
- **الشرح المختصر:** صفحة قصيرة لكل فصل فيها الفكرة والجداول وأسئلة سريعة، ويبقى الشرح المفصّل بزر واحد.
- **الكتابة على الشرائح:** قلم وتظليل وممحاة، وتنزيل الشرائح مع الملاحظات في ملف PDF.
- **التحديد:** نسخة مظللة من الشرائح، ونجمة على المهم منها.
- **محاكي الاختبار النهائي:** اختبار كامل لا تظهر إجاباته إلا بعد التسليم، مع ملفات للطباعة.
- **مجموعات أسئلة مستقلة، وملفات للميد والكويزات** بحلول ودون حلول.
- **ملخص شامل للمادة، وملف للمعادلات، وملف للمقارنات.**
- **ريلز:** مقاطع قصيرة متحركة لمراجعة الأفكار، بصوت أو دون صوت.
- **فيديوهات الشرح** داخل صفحة الفصل.

وكل ميزة منها اختيارية، ولا يظهر منها في الموقع إلا ما أُضيفت ملفاته. وطريقة إضافتها في `docs/FEATURES.md`.

ويحتوي القالب على ست مواد تجريبية جاهزة كُتب محتواها خصيصًا له: الرياضيات، والعلوم، واللغة الإنجليزية، والبرمجة، والإحصاء، ومهارات المذاكرة. ولكل مادة فصلان، فتظهر الميزات كلها من أول فتح للموقع:

| الميزة | أين تظهر |
|---|---|
| الشرائح مع التحديد | الفصل الأول من كل مادة |
| الشرائح دون تحديد | الفصل الثاني من كل مادة |
| القلم والتظليل على الشرائح | كل الفصول |
| العرض التفاعلي | الفصل الثاني من الرياضيات واللغة الإنجليزية والبرمجة ومهارات المذاكرة، والأول من العلوم والإحصاء |
| محاكي الفاينل، وملفات الميد والكويزات، والملخص الشامل، والمقارنات | صفحة كل مادة |
| الريلز | مقطع لكل مادة |
| ملف المعادلات | الرياضيات والإحصاء |
| مجموعة أسئلة مستقلة | الإحصاء |

والمادة ذات الرمز `DEMO` (الإحصاء) هي النموذج المستخدم في أمثلة الأوامر.

## البدء

1. **نسخ المستودع:** من زر **Use this template** في GitHub، أو بتنزيله ملفًا مضغوطًا. وإذا كان الموقع سيتضمن شرائح المقررات أو أسئلة اختباراتها، فيُجعل مستودعه **خاصًا (Private)**، لأن هذا المحتوى ملك أصحابه.
2. **المواد:** يُعدَّل الملف `data/courses.json`، ولكل مادة فيه: `code` رمز قصير، و`name` اسمها بالإنجليزية، و`name_ar` اسمها بالعربية، و`color` لونها، و`exam` تاريخ اختبارها النهائي. وبقية الحقول في `docs/FEATURES.md`. وتُحذف المواد التجريبية وملفاتها عند إضافة المواد الحقيقية، وتفاصيل ذلك في الملف نفسه.
3. **الفريق:** يُعدَّل الملف `data/team.json`، وفيه `owner` صاحب فكرة الموقع، و`members` أعضاء الفريق، وتظهر أسماؤهم أسفل كل صفحة.
4. **الفصول:** تُضاف المهارة `skills/haseela-chapter.zip` إلى الحساب في Claude، وتُفتح محادثة لكل مجموعة من الفصول تُرفق فيها شرائحها. والتفاصيل في `docs/CONTRIBUTING.md`.
5. **النشر:** تُفتح إعدادات المستودع في GitHub، ثم صفحة Pages، ويُختار الفرع `main` والمجلد الرئيسي (root).

## الأدوات

لتشغيل أدوات البناء على الجهاز:

```
cd tools
npm install
npx playwright install chromium
pip install pyyaml Pillow playwright pymupdf opencv-python-headless
```

ويلزم أيضًا poppler-utils، وLibreOffice إذا كانت الشرائح بصيغة pptx. ولاستخدام متصفح Chrome المثبّت على الجهاز، يُوضع مساره في المتغير `CHROME`.

ويمكن تجربة الأدوات على المادة التجريبية:

```
python3 tools/prep_slides.py DEMO 1 examples/demo-slides.pdf
COURSE=DEMO node tools/build.js 1
python3 tools/check.py DEMO
python3 tools/site_content.py DEMO
```

## هيكل الملفات

| المسار | المحتوى |
|---|---|
| `index.html` | صفحة «اليوم» |
| `course.html` | قائمة المواد، وصفحة كل مادة (`?c=DEMO`) |
| `chapter.html` | صفحة الفصل (`?c=DEMO&ch=1`) وتبويباتها |
| `bank.html` | بنك الأسئلة |
| `planner.html` | مخطط المذاكرة |
| `glossary.html` | القاموس |
| `reels.html` و`reels/` | الريلز: المشغّل والمقاطع وأصواتها |
| `assets/` | التصميم (`tokens.css` و`components.css` و`site.css` و`covers.css`)، والمنطق البرمجي (`app.js`)، ومكتبة KaTeX |
| `data/` | المواد (`courses.json`) والفريق (`team.json`) والشرح المختصر (`study/`) والريلز (`reels.json`) والفيديوهات (`videos.json`) |
| `content/<المادة>/` | ما يعرضه الموقع: فهرس الفصول `chapters.json`، ومجلد `chNN/` لكل فصل |
| `work/<المادة>/` | الملفات المكتوبة التي تُبنى منها الفصول |
| `tools/` | أدوات التجهيز والبناء والفحص |
| `docs/` | القواعد (`RULES.md`)، وطريقة العمل (`CONTRIBUTING.md`)، والميزات الاختيارية وإعداداتها (`FEATURES.md`)، وقوالب ملفات PDF (`approved-templates.md`) |
| `skills/` | مهارة haseela-chapter الخاصة بـ Claude |
| `examples/` | شرائح المواد التجريبية |

## الإعدادات

- **زر الإبلاغ عن خطأ:** يُخفى إذا كان المتغير `REPORT_FORM` فارغًا في أعلى الملف `assets/app.js`. ولتفعيله يُنشأ نموذج Google، ويُوضع رابطه ورقم كل حقل (entry) من خيار «الرابط المعبأ مسبقًا». ويعبّئ الزر تلقائيًا المادة والفصل والقسم ورقم الشريحة ورابط الصفحة.
- **التقدم:** يُحفظ في متصفح كل مستخدم (localStorage) ولا يُرسل إلى أي جهة، ويستطيع المستخدم نقله بين أجهزته من زر «حفظ التقدم».
- **التوقيت:** الحقل `utc_offset` في `data/courses.json` هو فرق التوقيت عن غرينتش، مثل `"+03:00"`، ويُستخدم لمعرفة لحظة انتهاء كل اختبار.
- **العمل دون اتصال:** يحفظ الملف `sw.js` الصفحات التي فُتحت. وعند استبدال صورة أو ملف PDF بالاسم نفسه، تُرفع قيمة `VERSION` في `sw.js`.

## التحديثات

تُنشر كل نسخة جديدة في صفحة [Releases](https://github.com/m000n-o00o/haseela-template/releases)، وتُوثَّق تغييراتها في `CHANGELOG.md`. ولتحديث الموقع، تُنسخ من النسخة الجديدة المجلدات `assets/` و`tools/` و`docs/` و`skills/`، وملفات `html` في المجلد الرئيسي، والملف `sw.js`، وتبقى المجلدات `data/` و`content/` و`work/` كما هي.

وعند الانتقال من الإصدار 1 إلى الإصدار 2 تُضاف أيضًا:

1. المجلد `reels/`، ومنه الملفات المشتركة `player.js` و`reel.css` و`break.html` والمجلد `audio/`.
2. ثلاثة ملفات في `data/`، وهي مطلوبة ولو كانت فارغة: `reels.json` ومحتواه `{"reels": []}`، و`videos.json` ومحتواه `{}`، و`study/index.json` ومحتواه `{}`.
3. لون كل مادة وتاريخ اختبارها في `data/courses.json`، وهما اختياريان.

وقبل النسخ، تُحفظ قيمة `REPORT_FORM` من `assets/app.js` القديم إن كانت مستخدمة، لتُعاد في الملف الجديد.

## الرخصة

حصيلة مجانية، وستبقى مجانية. ورخصتها [PolyForm Noncommercial 1.0.0](LICENSE)، وهي تتيح استخدامها وتعديلها ومشاركتها لأي غرض غير تجاري، كالدراسة والتعليم، وتمنع **بيعها واستخدامها تجاريًا**. ويجب أن يرافق أي نسخة تُشارَك الملفُ `LICENSE` والسطرُ `Required Notice` الوارد فيه.

ويُقدَّم القالب كما هو، دون أي ضمان. أما محتوى المواد الذي يُضاف إليه، من شرائح وأسئلة اختبارات، فمسؤوليته على من يضيفه، وحقوقه محفوظة لأصحابه.

---

## English

Haseela is a template for an interactive, bilingual (English/Arabic) study site that a student batch builds for itself, for use all semester: keeping up with lectures and preparing for quizzes, midterms and finals. Each chapter page shows slide-by-slide translation, a 2-page summary, a detailed explanation, an interactive visual, a glossary and MCQs with spaced repetition. It's a static site for GitHub Pages, with Node/Python tools to prepare, build and check chapters, and a Claude skill (`skills/haseela-chapter.zip`) that runs the workflow. Six sample courses with original content are included (mathematics, science, English, programming, statistics and study skills).

Version 2 adds a new look (one colour and drawing per course), short explanations, a pen and highlighter on the slides, teacher highlights, a final exam simulator, separate question sets, printable exams, course-wide summary, equations and comparisons sheets, short animated reels and embedded videos. All of them are optional: see `docs/FEATURES.md`.

Licensed under [PolyForm Noncommercial 1.0.0](LICENSE): free for any noncommercial use. Selling it, or using it commercially, isn't allowed. Keep your course slides and exam material in a private repo unless their authors allow publishing them.

Copyright (c) 2026 Sarah Al-Ghamdi
