<div dir="rtl">

# حصيلة

**قالب جاهز لموقع مذاكرة تبنيه دفعتك لموادها.** يجمع الموقع لكل شابتر السلايدات مع ترجمتها، والملخص، والشرح، والأسئلة، في صفحة واحدة تعمل على الجوال والكمبيوتر.

[English](#english) · [ابدأ الآن](#ابدأ-الآن) · [دليل الفريق](docs/CONTRIBUTING.md) · [آخر إصدار](https://github.com/m000n-o00o/haseela-template/releases/latest)

![أربع صفحات من الموقع: الرئيسية، والمواد، وصفحة مادة، والريلز](docs/preview.webp)

## ماذا يقدّم الموقع؟

**في كل شابتر**

- صورة كل سلايد وبجانبها ترجمتها، مع قلم وتظليل للكتابة عليها.
- ملخص في صفحتين، وشرح مختصر وآخر مفصّل.
- عرض تفاعلي يوضّح فكرة الشابتر خطوة بخطوة.
- أسئلة اختيار من متعدد وصح وخطأ، وقاموس لمصطلحات الشابتر.

**في كل مادة**

- محاكي للفاينل، لا تظهر إجاباته إلا بعد التسليم.
- ملفات للطباعة: الميد والكويزات والملخص الشامل والمقارنات والمعادلات.

**في الموقع كله**

- بنك أسئلة يعيد عليك ما أخطأت فيه، ومخطط للمذاكرة، وعدّ تنازلي لأقرب فاينل.
- ريلز قصيرة للمراجعة السريعة.
- وضع داكن، وتصفّح دون إنترنت للصفحات التي فتحتها من قبل.

في القالب ست مواد تجريبية ترى فيها هذه الميزات قبل أن تضيف موادك. ولا يظهر في موقعك إلا ما أضفت ملفاته، فابدأ بما تحتاجه فقط.

## ابدأ الآن

تحتاج إلى حساب في GitHub، وإلى مساعد ذكي مثل ChatGPT أو Claude أو Gemini لتجهيز الشباتر.

1. **أنشئ نسختك.** اضغط **Use this template** أعلى هذه الصفحة، ثم **Create a new repository**.
2. **انشر الموقع.** في مستودعك افتح **Settings** ثم **Pages**، واختر الفرع `main` والمجلد <code dir="ltr">/ (root)</code>، ثم اضغط **Save**. يظهر رابط موقعك في الصفحة نفسها بعد دقائق، وفيه المواد التجريبية.
3. **أضف موادك.** عدّل الملف `data/courses.json`، واكتب لكل مادة رمزها واسمها وتاريخ الفاينل:

   <div dir="ltr">

   ```json
   {
     "code": "DM",
     "name": "Data Mining",
     "name_ar": "تنقيب البيانات",
     "color": "#cfaaff",
     "art": "chart",
     "exam": "2027-05-20"
   }
   ```

   </div>

4. **أضف أسماء الفريق** في الملف `data/team.json`، وستظهر أسفل كل صفحة.
5. **جهّز أول شابتر** بالخطوات الموجودة في [دليل الفريق](docs/CONTRIBUTING.md).
6. **احذف المواد التجريبية** عندما لا تحتاجها. الخطوات في [دليل الميزات](docs/FEATURES.md#حذف-المواد-التجريبية).

> [!IMPORTANT]
> السلايدات وأسئلة الاختبارات ملك أصحابها، فلا تنشرها دون إذنهم. وجعل المستودع خاصًا (Private) لا يكفي: موقع GitHub Pages يبقى مفتوحًا لكل من يملك رابطه، والنشر من مستودع خاص يحتاج إلى اشتراك مدفوع مثل GitHub Pro.

## الأدلة

| الدليل | متى تحتاجه |
|---|---|
| [دليل الفريق](docs/CONTRIBUTING.md) | لتجهيز شابتر وإضافته إلى الموقع |
| [قواعد المحتوى](docs/RULES.md) | لمعرفة شكل الترجمة والملخص والأسئلة |
| [دليل الميزات](docs/FEATURES.md) | لإضافة المحاكي أو التحديد أو الريلز، ولضبط إعدادات الموقع |
| [تعليمات المساعد الذكي](AGENTS.md) | ملف يقرؤه المساعد نفسه ليعرف كيف يعمل. أرفقه له فقط |
| [سجل التغييرات](CHANGELOG.md) | لمعرفة الجديد، وللانتقال من إصدار إلى آخر |

## أين أجد كل شيء؟

| المجلد | ما فيه |
|---|---|
| `data` | المواد والفريق والشرح المختصر وروابط الفيديوهات. هنا تعدّل بيانات موقعك |
| `work` | النصوص التي تكتبها لكل مادة: الترجمة والملخص والأسئلة والشرح |
| `content` | الملفات التي يعرضها الموقع. تنتجها الأدوات من `work`، فلا تعدّلها بيدك |
| `reels` | الريلز |
| `examples` | سلايدات المواد التجريبية |
| `tools` | أدوات البناء والفحص |
| `skills` | مهارة جاهزة لمن يستخدم Claude |
| `assets` وملفات `html` | تصميم الموقع وصفحاته |

## تحديث موقعك

عند صدور [إصدار جديد](https://github.com/m000n-o00o/haseela-template/releases)، انسخ منه إلى مستودعك:

- المجلدات `assets` و`tools` و`docs` و`skills`.
- ملفات `html` والملفات `sw.js` و`AGENTS.md` و`CLAUDE.md` من المجلد الرئيسي.

واترك مجلداتك `data` و`content` و`work` كما هي. وإذا كان موقعك على الإصدار 1، فاتبع خطوات الانتقال في [سجل التغييرات](CHANGELOG.md#upgrading-from-1x).

## الرخصة

حصيلة مجانية لكل استخدام غير تجاري، برخصة [PolyForm Noncommercial 1.0.0](LICENSE). استخدمها وعدّلها وشاركها، لكن لا يجوز بيعها ولا استخدامها تجاريًا. وإذا شاركت نسخة منها، فأبقِ معها ملف `LICENSE` وسطر `Required Notice` الذي فيه.

يُقدَّم القالب كما هو دون ضمان، ومن يضيف محتوى إلى موقعه هو المسؤول عنه.

</div>

---

## English

**Haseela is a ready-made template for a study site that a student batch builds for its own courses.** Each chapter gets one page with its slides, Arabic translation, summary, explanation and questions, on phone and desktop. The interface is in Arabic.

**What you get**

- **Every chapter:** slides beside their translation, a pen and highlighter, a two-page summary, short and full explanations, an interactive visual, a glossary, and multiple-choice and true/false questions.
- **Every course:** a final exam simulator and printable files (midterm, quizzes, full summary, comparisons, equations).
- **The whole site:** a question bank with spaced repetition, a study planner, a countdown to the nearest final, short reels, dark mode, and offline access to pages you have already opened.

Six sample courses show these features. Your site only shows what you add files for.

**Get started**

1. Click **Use this template**, then **Create a new repository**.
2. In your repository, open **Settings > Pages**, choose the `main` branch and the `/ (root)` folder, then **Save**.
3. Add your courses in `data/courses.json` and your team in `data/team.json`.
4. Prepare chapters with any AI assistant: give it your files and ask it to follow [AGENTS.md](AGENTS.md). The [team guide](docs/CONTRIBUTING.md) (in Arabic) has the full steps.

> [!IMPORTANT]
> Slides and exam questions belong to their authors, so don't publish them without permission. A private repository isn't enough: a GitHub Pages site is open to anyone with the link, and publishing from a private repository needs a paid plan such as GitHub Pro.

**License:** [PolyForm Noncommercial 1.0.0](LICENSE). Free to use, change and share for any noncommercial purpose. Selling it or using it commercially isn't allowed.

Copyright (c) 2026 Sarah Al-Ghamdi
