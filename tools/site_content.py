"""Copy built chapters (.build/out/<COURSE>/chNN) into content/<COURSE>/chNN and update content/<COURSE>/chapters.json.

Usage (repo root): python3 tools/site_content.py [COURSE ...]   (default: every course that has built output)
Each course has its own chapters.json, so people working on different courses never overwrite each other.
"""
import glob, json, os, re, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data", "courses.json")
SKIP = {"مراجعة الترجمة.html"}
FILES = [("summary", "Summary"), ("slides", "Slides-Translation"), ("definitions", "Definitions"), ("questions", "Questions"), ("practice", "Practice")]

data = json.load(open(DATA, encoding="utf-8"))
wanted = set(sys.argv[1:])
for c in data["courses"]:
    out = os.path.join(ROOT, ".build", "out", c["code"])
    if (wanted and c["code"] not in wanted) or not os.path.isdir(out):
        continue
    idx = os.path.join(ROOT, "content", c["code"], "chapters.json")
    chapters = {ch["n"]: ch for ch in (json.load(open(idx, encoding="utf-8"))["chapters"] if os.path.exists(idx) else [])}
    for d in sorted(glob.glob(f"{out}/ch[0-9][0-9]")):
        n = int(d[-2:]); dst = os.path.join(ROOT, "content", c["code"], f"ch{n:02d}")
        # Keep the teacher's highlights (added later by tools/tahdeed.py) when a chapter is rebuilt
        keep = os.path.join(ROOT, ".build", "keep-tahdeed", c["code"], f"ch{n:02d}")
        if os.path.exists(keep): shutil.rmtree(keep)
        for x in ("tahdeed", "tahdeed.json", "v2", "brief"):  # v2 = second slide set, brief = teacher's summary mode; both built separately
            if os.path.exists(os.path.join(dst, x)):
                os.makedirs(keep, exist_ok=True); shutil.move(os.path.join(dst, x), os.path.join(keep, x))
        if os.path.exists(dst): shutil.rmtree(dst)
        shutil.copytree(d, dst, ignore=lambda p, names: [x for x in names if x in SKIP or x.endswith("-Explanation.pdf")])
        if os.path.isdir(keep):
            for x in os.listdir(keep): shutil.move(os.path.join(keep, x), os.path.join(dst, x))
            shutil.rmtree(keep)
        tr = json.load(open(f"{dst}/translation.json", encoding="utf-8"))
        viz = []
        for v in sorted(glob.glob(f"{dst}/viz/*.html")):
            t = re.search(r"<title>(.*?)</title>", open(v, encoding="utf-8").read(), re.S)
            viz.append({"file": "viz/" + os.path.basename(v), "title": t.group(1).strip() if t else os.path.basename(v)})
        files = {}
        for k, s in FILES:
            hit = glob.glob(f"{dst}/*-{s}.pdf")
            if hit: files[k] = os.path.basename(hit[0])
        has = sorted(f[:-5] for f in os.listdir(dst) if f.endswith(".json"))
        prev = chapters.get(n, {})
        chapters[n] = {"n": n, "title_en": tr["title_en"], "title_ar": tr["title_ar"], "slides": tr["slide_count"], "viz": viz, "files": files, "has": has}
        for x in ("v2", "brief", "review", "label_ar"):  # review = not a numbered chapter (a final review), shown by label_ar
            if prev.get(x): chapters[n][x] = prev[x]
    # Variant builds: v2 = second slide set (slides + translation, version switch on the slides tab);
    # brief = the teacher's summary of the chapter (slides + translation + terms + questions, «الملخص / الشابتر كامل» switch on the chapter page)
    for var in ("v2", "brief"):
        for d in sorted(glob.glob(f"{out}/{var}/ch[0-9][0-9]")):
            n = int(d[-2:]); dst = os.path.join(ROOT, "content", c["code"], f"ch{n:02d}", var)
            if n not in chapters: continue
            keep = os.path.join(ROOT, ".build", "keep-tahdeed", c["code"], f"ch{n:02d}-{var}")  # the variant's own highlights survive a rebuild
            if os.path.exists(keep): shutil.rmtree(keep)
            os.makedirs(keep)
            for x in os.listdir(dst) if os.path.isdir(dst) else []:
                if x in ("tahdeed", "tahdeed.json") or x.endswith(f"-Marked-{var.upper()}.pdf"): shutil.move(os.path.join(dst, x), os.path.join(keep, x))
            if os.path.exists(dst): shutil.rmtree(dst)
            shutil.copytree(d, dst, ignore=lambda p, names: [x for x in names if x in SKIP or x.startswith("_")])
            for x in os.listdir(keep): shutil.move(os.path.join(keep, x), os.path.join(dst, x))
            shutil.rmtree(keep)
            tr = json.load(open(f"{dst}/translation.json", encoding="utf-8"))
            files = {}
            for k, s in FILES:
                hit = glob.glob(f"{dst}/*-{s}-{var.upper()}.pdf")
                if hit: files[k] = os.path.basename(hit[0])
            hit = glob.glob(f"{dst}/*-Marked-{var.upper()}.pdf")  # rerun tools/tahdeed.py --pdf-only to refresh it
            if hit: files["marked"] = os.path.basename(hit[0])
            chapters[n][var] = {"slides": tr["slide_count"], "files": files}
    os.makedirs(os.path.dirname(idx), exist_ok=True)
    json.dump({"chapters": [chapters[k] for k in sorted(chapters)]}, open(idx, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(c["code"], len(chapters), "chapters")
