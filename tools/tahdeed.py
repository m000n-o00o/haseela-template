"""Add the teacher's highlights (التحديد) to a chapter: annotated slide pages with stars and highlighting.

Usage (repo root):
  python3 tools/tahdeed.py COURSE CHAPTER annotated.pdf [more.pdf ...] [--star 5,9] [--nostar 12] [--skip 3]

What it does:
  1. Renders every page of the annotated PDF(s).
  2. Matches each page to its original slide in content/COURSE/chNN/slides/ (image feature matching).
  3. Marks a slide as important (star) when a red mark sits in the page's top-left corner.
  4. Writes content/COURSE/chNN/tahdeed/sNN.webp, content/COURSE/chNN/tahdeed.json,
     and adds "tahdeed" to the chapter's entry in content/COURSE/chapters.json.
  5. Writes COURSE-ChNN-Slides-Translation-Marked.pdf: the chapter's slides PDF with each highlighted
     slide swapped for its marked copy (needs: pip install pymupdf).
  6. Prints a report and writes .build/tahdeed-COURSE-chNN.html (side-by-side check of every match).

Only rebuild the marked PDF (e.g. after the slides PDF was rebuilt):  python3 tools/tahdeed.py COURSE CHAPTER --pdf-only

Second slide set (النسخة 2):  add --variant v2  (reads and writes content/COURSE/chNN/v2, marked PDF listed as v2.files.marked)
One PDF for several chapters:  --pages 51-96  (only these pages; the other options count from the first of them)
Added pages:  --extra 23,26   these pages of the annotated PDF are not slides: each one continues the slide before it
              (saved as tahdeed/sNN-2.webp, listed under "extra", shown under that slide and added to the marked PDF)
Fixing the automatic result:
  --star 5,9    force slides 5 and 9 to be important     --nostar 12   remove the star from slide 12
  --skip 3      ignore page 3 of the annotated PDF (1-based, counted across all PDFs in order)
  --map 7=14    page 7 belongs to slide 14 (when the matcher picked the wrong slide)
  --no-trim     keep the page's white borders (use it when the slides themselves are white or nearly white and get cropped)
  --label "مهم للميد"   what the stars mean when they are not the general "مهم" (shown on the badge, the filter and the marked PDF)
"""
import argparse, glob, json, os, subprocess, sys, tempfile
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MIN_INLIERS = 18  # below this a page is reported as "not matched"
STRONG = 60       # a match this strong is accepted even when a similar-looking slide scores close


def nums(s):
    return [int(x) for x in s.split(",") if x.strip()] if s else []


def render(pdfs, dpi=110, span=()):
    tmp = tempfile.mkdtemp(prefix="tahdeed-")
    pages = []
    for i, pdf in enumerate(pdfs):
        subprocess.run(["pdftoppm", "-r", str(dpi), *(["-f", span[0], "-l", span[1]] if span else []), "-png", pdf, os.path.join(tmp, f"f{i:02d}")], check=True)
        pages += sorted(glob.glob(os.path.join(tmp, f"f{i:02d}-*.png")))
    return pages


def trim(img):
    """Crop plain white borders around the page content."""
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    ys, xs = np.where(g < 245)
    if len(xs) == 0: return img
    return img[max(ys.min() - 4, 0):ys.max() + 5, max(xs.min() - 4, 0):xs.max() + 5]


def features(orb, img, width=900):
    s = width / img.shape[1]
    g = cv2.cvtColor(cv2.resize(img, None, fx=s, fy=s), cv2.COLOR_BGR2GRAY)
    return orb.detectAndCompute(g, None)


def inliers(bf, a, b):
    ka, da = a; kb, db = b
    if da is None or db is None or len(ka) < 8 or len(kb) < 8: return 0
    good = [m for m, n in (p for p in bf.knnMatch(da, db, k=2) if len(p) == 2) if m.distance < 0.75 * n.distance]
    if len(good) < 8: return len(good) // 2
    src = np.float32([ka[m.queryIdx].pt for m in good]); dst = np.float32([kb[m.trainIdx].pt for m in good])
    _, mask = cv2.findHomography(src, dst, cv2.RANSAC, 6.0)
    return int(mask.sum()) if mask is not None else 0


def has_star(img):
    """A red mark in the top-left corner (the star)."""
    h, w = img.shape[:2]
    corner = img[: int(h * 0.22), : int(w * 0.16)]
    hsv = cv2.cvtColor(corner, cv2.COLOR_BGR2HSV)
    red = cv2.inRange(hsv, (0, 90, 80), (10, 255, 255)) | cv2.inRange(hsv, (165, 90, 80), (180, 255, 255))
    return red.mean() / 255 > 0.012


def marked_pdf(chdir, course, n, suf=""):
    """Copy the slides+translation PDF and swap in the marked slide images (one page with an image per slide)."""
    try:
        import pymupdf
    except ImportError:
        print("  marked PDF skipped: pip install pymupdf"); return
    src = os.path.join(chdir, f"{course}-Ch{n:02d}-Slides-Translation{suf}.pdf")
    tj = os.path.join(chdir, "tahdeed.json")
    if not os.path.exists(src) or not os.path.exists(tj): print("  marked PDF skipped: no slides PDF or tahdeed.json"); return
    J = json.load(open(tj, encoding="utf-8")); T = J["slides"]
    extra = f" · علامات الأهمية فيها: {J['label']}" if J.get("label") else ""
    doc = pymupdf.open(src); swapped = 0
    at = [i for i in range(1, doc.page_count) if doc[i].get_images()]  # slide k's page (a long translation can spill onto an extra page)
    for k, v in T.items():
        k = int(k)
        if not v.get("image") or k > len(at): continue
        page = doc[at[k - 1]]; ims = page.get_images(full=True)
        if len(ims) != 1: continue
        xref, w, h = ims[0][0], ims[0][2], ims[0][3]
        img = cv2.imread(os.path.join(chdir, v["image"]))
        # pad to the original slide's shape so the page layout stays the same
        ih, iw = img.shape[:2]; tw, th = (iw, round(iw * h / w)) if iw * h / w >= ih else (round(ih * w / h), ih)
        canvas = np.full((th, tw, 3), 255, np.uint8)
        y, x = (th - ih) // 2, (tw - iw) // 2; canvas[y:y + ih, x:x + iw] = img
        if tw > 1280: canvas = cv2.resize(canvas, (1280, round(th * 1280 / tw)), interpolation=cv2.INTER_AREA)  # keeps the PDF small
        ok, buf = cv2.imencode(".jpg", canvas, [cv2.IMWRITE_JPEG_QUALITY, 80])
        box = page.get_image_rects(xref)
        page.replace_image(xref, stream=buf.tobytes()); swapped += 1
        if v.get("note") and box:  # in the empty space under the slide and its caption
            r = box[0]
            page.insert_htmlbox(pymupdf.Rect(r.x0, r.y1 + 26, r.x1, r.y1 + 130), f'<p dir="rtl" style="text-align:right;font-size:11px;line-height:1.6;color:#2b1836"><b>توضيح التحديد:</b> {v["note"]}</p>')
    for k in sorted((int(k) for k, v in T.items() if v.get("extra") and int(k) <= len(at)), reverse=True):  # last first, so page numbers in `at` stay right
        pos = at[k] if k < len(at) else doc.page_count  # after the slide's page(s), before the next slide
        for x in reversed(T[str(k)]["extra"]):
            img = cv2.imread(os.path.join(chdir, x)); ih, iw = img.shape[:2]
            if iw > 1280: img = cv2.resize(img, (1280, round(ih * 1280 / iw)), interpolation=cv2.INTER_AREA)
            ok, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 80])
            r = doc[0].rect; page = doc.new_page(pno=pos, width=r.width, height=r.height)
            w = r.width - 2 * 60; page.insert_image(pymupdf.Rect(60, 40, 60 + w, 40 + w * ih / iw), stream=buf.tobytes())
            page.insert_text((60, 40 + w * ih / iw + 16), f"Slide {k} / {len(at)} (cont.)", fontsize=8, color=(.4, .4, .4))
    if swapped and doc.page_count > 0:
        cover = doc[0]
        r = cover.rect
        cover.insert_htmlbox(pymupdf.Rect(r.x0 + 40, r.y1 - 70, r.x1 - 40, r.y1 - 30),
                             f'<p dir="rtl" style="text-align:center;font-size:12px;color:#5b3768">نسخة التحديد: السلايدات مع تحديد النقاط المهمة{extra}</p>')
    out = os.path.join(chdir, f"{course}-Ch{n:02d}-Slides-Translation-Marked{suf}.pdf")
    doc.save(out, garbage=3, deflate=True); doc.close()
    print(f"  marked PDF: {swapped} slides swapped -> {os.path.basename(out)}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("course"); ap.add_argument("chapter", type=int); ap.add_argument("pdfs", nargs="*")
    ap.add_argument("--star", default=""); ap.add_argument("--nostar", default=""); ap.add_argument("--skip", default="")
    ap.add_argument("--map", action="append", default=[])
    ap.add_argument("--label", default="")
    ap.add_argument("--extra", default=""); ap.add_argument("--variant", default=""); ap.add_argument("--pages", default=""); ap.add_argument("--dpi", type=int, default=110)
    ap.add_argument("--pdf-only", action="store_true"); ap.add_argument("--no-trim", action="store_true")
    a = ap.parse_args()
    C, n = a.course, a.chapter
    chdir = os.path.join(ROOT, "content", C, f"ch{n:02d}")
    suf = ""
    if a.variant: chdir = os.path.join(chdir, a.variant); suf = "-" + a.variant.upper()
    if a.pdf_only:
        marked_pdf(chdir, C, n, suf); return
    if not a.pdfs: ap.error("give the annotated PDF(s), or --pdf-only")
    tr = json.load(open(os.path.join(chdir, "translation.json"), encoding="utf-8"))
    slides = [os.path.join(chdir, s["image"]) for s in tr["slides"]]
    orb = cv2.ORB_create(2000); bf = cv2.BFMatcher(cv2.NORM_HAMMING)
    sf = [features(orb, cv2.imread(p)) for p in slides]
    forced = {int(k): int(v) for k, v in (m.split("=") for m in a.map)}
    skip = set(nums(a.skip))

    best = {}  # slide number -> (score, page index, image, star)
    report = []
    pages = render(a.pdfs, a.dpi, a.pages.split("-") if a.pages else ())
    # Added pages: take them out of the matching and remember the page each one follows (page numbers below count without them)
    extra, kept = {}, []
    for i, p in enumerate(pages, 1):
        if i in nums(a.extra) and kept: extra.setdefault(len(kept), []).append(p)
        else: kept.append(p)
    pages = kept
    full = False
    if len(pages) == len(slides) and not forced and not skip:
        # A full annotated copy of the deck: check a few pages, and if they line up, page i is slide i
        probe = [k for k in range(0, len(pages), max(1, len(pages) // 6))]
        hits = sum(int(np.argmax([inliers(bf, features(orb, trim(cv2.imread(pages[k]))), f) for f in sf])) == k for k in probe)
        if hits >= len(probe) - 1:
            forced = {k + 1: k + 1 for k in range(len(pages))}
            full = True
            print("  full deck detected: page i = slide i (stars only from --star, since red marks near titles are common)")
    for i, page in enumerate(pages, 1):
        if i in skip: report.append((i, None, 0, False, "skipped")); continue
        img = cv2.imread(page) if a.no_trim else trim(cv2.imread(page))
        if i in forced:
            sn, sc = forced[i], 999
        else:
            pf = features(orb, img)
            scores = [inliers(bf, pf, f) for f in sf]
            order = np.argsort(scores)[::-1]; k = int(order[0]); sn, sc = k + 1, scores[k]
            # Pages from another chapter only share the slide template (logo, footer), so they score
            # about the same against many slides: demand a clear winner.
            # (Neighbouring slides of the same chapter can look alike too, so a strong match always wins.)
            if sc < STRONG and len(order) > 1 and sc < 1.6 * scores[int(order[1])]: sc = min(sc, MIN_INLIERS - 1)
        star = has_star(img) and not full
        if sc < MIN_INLIERS:
            report.append((i, sn, sc, star, "not matched")); continue
        note = ""
        if sn in best:
            note = f"duplicate of page {best[sn][1]}"
            if sc <= best[sn][0]: report.append((i, sn, sc, star, note + " (kept the other)")); continue
        best[sn] = (sc, i, img, star or (best.get(sn, (0, 0, 0, False))[3]))
        report.append((i, sn, sc, star, note))

    for s in nums(a.star):
        if s in best: best[s] = best[s][:3] + (True,)
    out = {"slides": {}}
    if a.label: out["label"] = a.label
    old = os.path.join(chdir, "tahdeed.json")  # hand-written notes ("note" in tahdeed.json) survive a rerun
    notes = {k: v["note"] for k, v in json.load(open(old, encoding="utf-8"))["slides"].items() if v.get("note")} if os.path.exists(old) else {}
    tdir = os.path.join(chdir, "tahdeed")
    if os.path.isdir(tdir):
        for f in os.listdir(tdir): os.remove(os.path.join(tdir, f))
    os.makedirs(tdir, exist_ok=True)
    for sn, (sc, i, img, star) in sorted(best.items()):
        s = 1600 / img.shape[1] if img.shape[1] > 1600 else 1
        cv2.imwrite(os.path.join(tdir, f"s{sn:02d}.webp"), cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 78])
        out["slides"][str(sn)] = {"image": f"tahdeed/s{sn:02d}.webp", "star": bool(star) and sn not in nums(a.nostar)}
        for j, p in enumerate(extra.get(i, []), 2):
            x = cv2.imread(p); bg = x[x.shape[0] * 9 // 10, x.shape[1] // 2].astype(int)
            rows = np.where((np.abs(x[: int(x.shape[0] * .96)].astype(int) - bg).max(axis=2) > 40).any(axis=1))[0]  # drop the empty bottom of the page
            x = x[: min(rows.max() + 30, x.shape[0])] if len(rows) else x
            cv2.imwrite(os.path.join(tdir, f"s{sn:02d}-{j}.webp"), x, [cv2.IMWRITE_WEBP_QUALITY, 78])
            out["slides"][str(sn)].setdefault("extra", []).append(f"tahdeed/s{sn:02d}-{j}.webp")
    for s in nums(a.star):
        if str(s) not in out["slides"]: out["slides"][str(s)] = {"star": True}
    for k, t in notes.items():
        if k in out["slides"]: out["slides"][k]["note"] = t
    json.dump(out, open(os.path.join(chdir, "tahdeed.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    marked_pdf(chdir, C, n, suf)

    idx = os.path.join(ROOT, "content", C, "chapters.json")
    d = json.load(open(idx, encoding="utf-8"))
    for c in d["chapters"]:
        if c["n"] == n and a.variant: c[a.variant]["files"]["marked"] = f"{C}-Ch{n:02d}-Slides-Translation-Marked{suf}.pdf"
        elif c["n"] == n and "tahdeed" not in c["has"]: c["has"] = sorted(c["has"] + ["tahdeed"])
    json.dump(d, open(idx, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    os.makedirs(os.path.join(ROOT, ".build"), exist_ok=True)
    html = os.path.join(ROOT, ".build", f"tahdeed-{C}-ch{n:02d}{suf}.html")
    rel = f"../content/{C}/ch{n:02d}/" + (a.variant + "/" if a.variant else "")
    rows = "".join(f"<tr><td>{s}</td><td>{'★' if v.get('star') else ''}</td><td><img src='{rel}{tr['slides'][s - 1]['image']}'></td><td>{'<img src=' + rel + v['image'] + '>' if v.get('image') else ''}</td></tr>"
                   for s, v in sorted(((int(k), v) for k, v in out["slides"].items())))
    open(html, "w", encoding="utf-8").write(f"<meta charset=utf-8><style>img{{width:380px}}td{{vertical-align:top;padding:6px;border-bottom:1px solid #ccc}}</style><table><tr><th>slide</th><th>star</th><th>original</th><th>tahdeed</th></tr>{rows}</table>")

    print(f"{C} ch{n:02d}: {len(best)} slides with highlights, {sum(v.get('star', False) for v in out['slides'].values())} starred, {len(slides)} slides in chapter")
    for i, sn, sc, star, note in report:
        if note: print(f"  page {i}: slide {sn} score {sc} {'star ' if star else ''}- {note}")
    print("  check:", os.path.relpath(html, ROOT))


if __name__ == "__main__":
    main()
