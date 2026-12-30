<div dir="rtl">

# حصيلة

حصيلة قالب مجاني لإنشاء موقع مذاكرة للمقررات الجامعية. يعرض الموقع كل فصل من المقرر في صفحة واحدة، تضم الشرائح مع ترجمتها إلى العربية، وملخصًا، وشرحًا، وأسئلة للتدريب.

![صور من الموقع: الصفحة الرئيسية، وصفحة المواد، وصفحة مادة، والمقاطع القصيرة](docs/preview.webp)

[English](#english)

## المزايا

- **الشرائح المترجمة:** تظهر ترجمة كل شريحة بجانبها، مع إمكانية الكتابة عليها والتظليل.
- **الملخص والشرح:** ملخص في صفحتين، وشرح مختصر، وشرح مفصّل.
- **العروض التفاعلية:** رسوم متحركة توضّح الأفكار الصعبة خطوة بخطوة.
- **بنك الأسئلة:** أسئلة مع شرح إجاباتها، ويتكرر منها ما أخطأ فيه الطالب حتى يتقنه.
- **محاكي الاختبار النهائي:** اختبار كامل تظهر نتيجته وشرح إجاباته بعد التسليم.
- **أدوات المراجعة:** مقاطع قصيرة، وقاموس للمصطلحات، وملفات جاهزة للطباعة.
- **تنظيم المذاكرة:** مخطط للمذاكرة، وعدّ تنازلي لأقرب اختبار نهائي.

يعمل الموقع على الجوال والحاسب، ويدعم الوضع الداكن، ويتيح تصفّح الصفحات التي سبق فتحها دون اتصال بالإنترنت. ويتضمن القالب ست مواد تجريبية توضّح هذه المزايا.

## طريقة الاستخدام

### 1. إنشاء نسخة من القالب

اضغط **Use this template** أعلى الصفحة، ثم اختر **Create a new repository**.

### 2. نشر الموقع

افتح إعدادات المستودع (**Settings**)، ثم صفحة **Pages**، واختر الفرع `main`، ثم اضغط **Save**. وسيظهر رابط الموقع في الصفحة نفسها خلال دقائق.

### 3. إضافة المواد

أضف بيانات كل مادة إلى الملف `data/courses.json` بالصيغة الآتية:

<div dir="ltr">

```json
{
  "code": "DM",
  "name": "Data Mining",
  "name_ar": "تنقيب البيانات",
  "color": "#cfaaff",
  "exam": "2027-05-20"
}
```

</div>

### 4. تجهيز الفصول

يمكن تجهيز الفصول بأي مساعد ذكاء اصطناعي قادر على تشغيل الأوامر والتعامل مع الملفات. أرفق له ملفات القالب وشرائح الفصل، ثم أرسل إليه الطلب الآتي:

> اقرأ الملف AGENTS.md واتبع تعليماته، ثم جهّز الفصل الأول من مادة DM من الشرائح المرفقة.

يتضمن الملف [AGENTS.md](AGENTS.md) جميع التعليمات التي يحتاج إليها المساعد. وتنبغي مراجعة الترجمة والأسئلة قبل نشرها، لاحتمال وقوع أخطاء فيها.

### 5. حذف المواد التجريبية

احذف المواد التجريبية عند الاستغناء عنها، وفق [الخطوات الموضحة هنا](docs/FEATURES.md#حذف-المواد-التجريبية).

> [!IMPORTANT]
> الموقع المنشور متاح لكل من لديه رابطه، حتى لو كان المستودع خاصًا. وحقوق الشرائح وأسئلة الاختبارات محفوظة لأصحابها، ولا يجوز نشرها دون إذنهم.

## المراجع

- [المزايا والإعدادات](docs/FEATURES.md): طريقة إضافة المزايا الاختيارية وضبط إعدادات الموقع.
- [قواعد المحتوى](docs/RULES.md): معايير كتابة الترجمة والملخصات والأسئلة.
- [سجل التغييرات](CHANGELOG.md): محتوى كل إصدار، وطريقة تحديث الموقع إليه.

## الرخصة

حصيلة متاحة مجانًا للاستخدام غير التجاري بموجب رخصة [PolyForm Noncommercial 1.0.0](LICENSE). وتتيح الرخصة استخدام القالب وتعديله ومشاركته، وتمنع بيعه واستخدامه تجاريًا.

</div>

---

## English

Haseela is a free template for building a study site for your university courses. Give it a course's slides, and each chapter becomes one page with the slides translated into Arabic, a summary, an explanation and practice questions. The interface is in Arabic.

It also has a final exam simulator, a question bank that repeats what you got wrong, interactive visuals, short reels, a glossary, printable files, a study planner and dark mode. Six sample courses are included, so you can try everything first.

**How to use it**

1. Click **Use this template**, then **Create a new repository**.
2. Open **Settings > Pages**, choose the `main` branch and click **Save**.
3. Add your courses in `data/courses.json`.
4. Give the files and your slides to an AI assistant that can run commands, and ask it to follow [AGENTS.md](AGENTS.md). Review its work before you publish it.

> [!IMPORTANT]
> Your site is open to anyone with the link, even if the repository is private. Slides and exam questions belong to their authors, so ask them before you publish.

**License:** [PolyForm Noncommercial 1.0.0](LICENSE). Free to use, change and share. Selling it or using it commercially isn't allowed.

Copyright (c) 2026 Sarah Al-Ghamdi
