# Changelog

All notable changes to the Haseela template. Versions follow [Semantic Versioning](https://semver.org/): MAJOR for changes that break existing sites, MINOR for new features, PATCH for fixes.

## [Unreleased]

## [2.1.1] - 2026-12-30

- Fixed: two Haseela sites under the same GitHub account (`name.github.io`) shared one saved progress and study plan in the browser, so one site's plan showed up in the other. Each site now keeps its own.
- The offline cache is also separate for each site.
- To update: replace `assets/`, `reels/player.js`, `sw.js` and all root `*.html` files. Saved progress carries over by itself.

## [2.1.0] - 2026-12-30

- The site now follows the whole semester, not only finals. Each course has `exams` in `data/courses.json`: quizzes, midterm and final, each with its date and the chapters it covers. All dates are optional.
- Today page: shows the next chapter to study, and counts down only when an exam is a week away or less.
- Course page: a list of the course's dates.
- Study planner: finishes the chapters of each quiz or exam before its date, and works with no dates at all.
- The exam simulator is no longer only for the final: versions can be named (`titles`). Renamed `final_sim` to `exam_sim` (setting, yaml, tool and files).
- `AGENTS.md`: complete instructions that any AI assistant can follow, not only Claude. `CLAUDE.md` and the `haseela-chapter` skill now point to it.
- Docs: README rewritten to be shorter and clearer, with a preview image. Site settings moved to `docs/FEATURES.md`.
- Docs: `docs/CONTRIBUTING.md` removed. How a team divides its work is up to the team, and the chapter steps are in `AGENTS.md`.
- Docs: corrected the privacy note. A GitHub Pages site is public even when its repository is private.

### Updating from 2.0.0
Replace `assets/`, `tools/`, `docs/`, `skills/`, all root `*.html` files, `sw.js`, `AGENTS.md` and `CLAUDE.md`. Your `data/`, `content/` and `work/` stay as they are, and `exam` / `exam_end` still work for a final alone. If you use the simulator: rename `work/<COURSE>/final_sim.yaml` to `exam_sim.yaml` and `"final_sim"` to `"exam_sim"` in `data/courses.json`, then run `tools/exam_sim.js`, `KIND=sim tools/exam_pdf.js` and `tools/exam_sim.js` again.

## [2.0.0] - 2026-12-30

A new design and a full set of optional study features. Existing chapters keep working; see "Upgrading" below.

### Added
- New look: one colour and one drawing per course (`color` and `art` in `data/courses.json`), a countdown to the nearest final on the today page, and four chapter tabs.
- Short explanation for a chapter (`data/study/`), with quick questions. The full explanation stays one button away.
- Pen, highlighter and eraser on the slides, saved on the device, and "slides with my notes" as a PDF.
- Teacher's highlights on the slides, with stars and an important-only filter (`tools/tahdeed.py`).
- A second slide set for a chapter, and a teacher's-summary mode.
- Final exam simulator: answers only after handing in, then the score, chapters to review and explanations (`tools/final_sim.js`).
- Separate question sets (`tools/question_set.js`) and printable exams with and without answers (`tools/exam_pdf.js`).
- Course-wide comprehensive summary, equations sheet and comparisons sheet; new tidy summary layout (`tools/tidy_summary.js`).
- Reels: short animated clips with an optional voice, a brain break, and voice tools (`tools/narration/`).
- Explanation videos from Google Drive inside a chapter (`data/videos.json`).
- Exam badges on questions (midterm and quiz first in every list), true/false chapter questions, exam end time, and study plan export to a calendar.
- Six ready sample courses with original content, two chapters each, that show every feature.
- `docs/FEATURES.md`: how to add and configure every optional feature.

### Changed
- `tools/check.py` accepts true/false questions as well as 4-choice MCQ, and summaries of one or two pages.
- The 404 page works under any repository name or a custom domain.

### Upgrading from 1.x
1. Keep your `REPORT_FORM` value from `assets/app.js`, if you use it.
2. Replace `assets/`, `tools/`, `docs/`, `skills/`, all root `*.html` files and `sw.js`, and add `reels/` (only `player.js`, `reel.css`, `break.html` and `audio/`).
3. Add the required data files: `data/reels.json` with `{"reels": []}`, `data/videos.json` with `{}` and `data/study/index.json` with `{}`.
4. Put `REPORT_FORM` back, and add `color`, `art` and `exam` to your courses if you want them. Your `content/` and `work/` stay as they are.

## [1.0.1] - 2026-11-23

- Docs: describe Haseela as an all-semester study site, not only for finals.
- Docs: README, contributing guide and rules rewritten in clear Modern Standard Arabic.

## [1.0.0] - 2026-11-23

First public release.

- Static study site for GitHub Pages: today page, courses, chapter pages (explanation, slides with translation, interactive visual, terms, questions, files), question bank with spaced repetition, study planner, glossary, dark mode, offline support and progress export/import.
- Tools to prepare slides, build chapter files and PDFs, check chapters and pack a course's work.
- Approved PDF templates for the chapter summary, questions and definitions.
- `haseela-chapter` skill for Claude.
- Demo course (`DEMO`) with original sample content.
- PolyForm Noncommercial 1.0.0 license.
