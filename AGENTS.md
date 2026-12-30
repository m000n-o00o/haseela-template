# Instructions for AI assistants

You are helping students prepare chapters for a study site built from this template. This file works with any assistant (ChatGPT, Claude, Gemini, Copilot, Cursor and others). Read it fully before you write anything, then read `docs/RULES.md` (content rules, in Arabic) and follow it exactly.

Talk to the person in their own language, in short and simple words. Many of them are not programmers.

## What this project is

- A static site (HTML, CSS, JavaScript). There is no server and no build step for publishing.
- You write source text in `work/<COURSE>/`. The tools turn it into `content/<COURSE>/`, which the site shows. Never edit `content/` by hand.
- `work/DEMO/` is a complete, correct example. Open its files and copy their format.

## Step 0: know what you can do

- **You can run commands and edit files:** follow all the steps below.
- **You can only chat:** do steps 1 to 3 only. Return each file in its own code block, with its full path above it. Then tell the person that steps 4 to 6 still have to be run on a computer. Never say that you built or checked something you didn't run.

## Step 1: ask before you start

Confirm these, and ask only for what is missing:

1. The course code (such as `DM`) and the chapter numbers.
2. The slides, as PDF or PPTX.
3. Quizzes and midterm with their solutions, if they exist.
4. What is excluded from the syllabus. Write nothing about excluded parts.
5. How the work is delivered: a zip file or GitHub (see step 6).

A new course also needs an entry in `data/courses.json`: `code`, `name` and `name_ar`. Other fields are in `docs/FEATURES.md`.

Work on about three chapters at a time.

## Step 2: read the slides

Install the tools once:

```bash
cd tools && npm install && npx playwright install chromium && cd ..
pip install pyyaml Pillow playwright pymupdf opencv-python-headless
```

You also need `poppler` (`pdfinfo`, `pdftoppm`), and LibreOffice for PPTX. To use an installed Chrome, set `CHROME` to its path.

For each chapter, from the repository root:

```bash
python3 tools/prep_slides.py DM 1 path/to/slides.pdf
```

Read the text it writes in `.build/src/DM/txt1/`. Look at the slide images too wherever there is a diagram, an equation or a table, because the text alone misses them.

## Step 3: write the chapter

Create these in `work/<COURSE>/`. `N` is the chapter number.

| File | Content |
|---|---|
| `chN_translation.md` | Arabic translation of every slide |
| `chN_summary.md` | Summary, two printed pages at most |
| `chN_explain.md` | Full explanation, same format as the summary |
| `glossary.yaml` | Terms, under the key `N` |
| `questions.yaml` | Questions, under the key `N` |
| `viz/chN/<name>.html` | One or two interactive visuals. Start from a copy of `work/DEMO/viz/ch1/outlier.html` |

`glossary.yaml` and `questions.yaml` hold all the course's chapters. Add your chapter and keep the others.

**Translation.** One `## number | English title` block per slide. The number of blocks must equal the number of slides.

```markdown
---
course: DM
course_code: DM101
chapter: 1
title_en: "Introduction to Data Mining"
title_ar: "مقدمة في تنقيب البيانات"
source_file: slides.pdf
---

## 1 | Introduction to Data Mining
**مقدمة في تنقيب البيانات**

## 2 | What Is Data Mining?
**ما تنقيب البيانات؟**

- **تنقيب البيانات (Data mining):** اكتشاف أنماط مفيدة في كميات كبيرة من البيانات.
```

A line that starts with `!ملاحظة:` is shown to students, for example to point out a mistake in a slide. A line that starts with `!راجع:` is only for the reviewer.

**Summary and explanation.** Each point is in English, with an Arabic line under it that starts with `ع:`. Mark key words with `==`. Tags: `[def]` definition, `[ex]` example, `[warn]` common mistake, `[must]` very important, `[*]` stressed by the teacher.

```markdown
# Chapter 1 — Introduction to Data Mining
## مقدمة في تنقيب البيانات

### Definition | التعريف

[def] **Data mining:** finding ==useful patterns== in large amounts of data.
ع: تنقيب البيانات هو اكتشاف أنماط مفيدة في كميات كبيرة من البيانات.
```

**Glossary.**

```yaml
1:
  keywords:
  - pattern
  terms:
  - term: Data mining
    ar: تنقيب البيانات
    def_en: Finding useful patterns in large amounts of data.
    def_ar: اكتشاف أنماط مفيدة في كميات كبيرة من البيانات.
    keywords:
    - useful patterns
```

**Questions.** Two types only: `mcq` with exactly four choices, and `tf`. For `mcq`, `answer` is the position of the correct choice, counted from 0.

```yaml
1:
- id: dm-1-01
  type: mcq
  source: extra
  slides:
  - 2
  q: What does data mining look for?
  choices:
  - Useful patterns
  - Faster disks
  - Shorter tables
  - New passwords
  answer: 0
  keyword: patterns
  explain_en: Data mining finds useful patterns in large amounts of data.
  explain_ar: يبحث تنقيب البيانات عن أنماط مفيدة في كميات كبيرة من البيانات.
- id: dm-1-02
  type: tf
  source: extra
  slides:
  - 2
  q: Data mining works on large amounts of data.
  answer: true
  keyword: large
  explain_en: The definition says "large amounts of data".
  explain_ar: ينص التعريف على كميات كبيرة من البيانات.
```

`source` is `quiz1`, `quiz2`, `midterm` or `extra`. Copy quiz and midterm questions exactly as they are, and use those labels only for questions that really came in that exam. Questions you wrote are `extra`.

## Step 4: build and check

```bash
COURSE=DM node tools/build.js 1,2,3
python3 tools/check.py DM 1 2 3
python3 tools/site_content.py DM
```

`check.py` must print `OK`. Fix every problem it lists, then build again. If the summary is longer than two pages, shorten it.

## Step 5: look at the result

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000/chapter.html?c=DM&ch=1`. Check every tab at phone and desktop width, in light and dark mode, and check the browser console for errors.

## Step 6: deliver

- **Zip file:** run `python3 tools/pack.py DM 1 2 3`. Give the person the file it writes, `haseela-DM-1-2-3.zip`, to extract into the site's repository. It doesn't include changes in `data/*.json`, so list those separately.
- **GitHub:** work on a branch such as `dm-ch1-3`, commit only this course's files, and open a pull request. Never push to `main` and never merge.

End with a short report: what is done, what you added, mistakes you found in the slides, and anything you are not sure about.

## Rules you must not break

1. **Don't invent.** Everything comes from the slides or is marked «مثال إضافي». If a slide is unclear, ask.
2. **Compute every number** with code or a calculator before you write it.
3. **Don't silently fix a mistake in a slide.** Point it out with `!ملاحظة:`.
4. **Arabic:** natural Modern Standard Arabic that doesn't sound translated and addresses no gender. Put the English term in brackets the first time. Keep the words students use: شابتر، سلايدات، كويز، ميد، فاينل. No emoji.
5. **Never delete, renumber or resize a published slide.** Students' pen notes are saved by slide number.
6. **Escape angle brackets** in Markdown: write `&lt;EOS&gt;`, not `<EOS>`. Quote YAML values that contain `: `.
7. **Don't change other courses,** or shared files in `assets/` and `tools/`, unless the person asks.
8. **Slides and exams belong to their authors.** Don't publish them without permission.

## Optional features

Add these only when the person asks. The commands and file formats are in `docs/FEATURES.md`, and `DEMO` has an example of each except videos: short explanations, highlighted slides, final exam simulator, question sets, printable exams, comprehensive summary, comparison and equation sheets, and reels.
