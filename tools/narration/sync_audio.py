"""Match a reel's line timings to its recorded voice.

Usage (from the repo root):  python tools/narration/sync_audio.py            -> every reel that has audio
                             python tools/narration/sync_audio.py DEMO-ch01    -> one reel
Needs ffmpeg. Finds the pauses in reels/audio/<REEL>.mp3 (or .m4a), picks the pause that ends each
spoken line (by where the line should fall given its length, preferring longer pauses), and writes each
line's length into reels/<REEL>.html as <p data-d="ms" data-v="ms spoken">, so the visuals follow the voice.
"""
import glob, os, re, shutil, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
REELS = os.path.join(ROOT, 'reels')


def audio_for(name):
    for ext in ('.mp3', '.m4a'):
        p = os.path.join(REELS, 'audio', name + ext)
        if os.path.exists(p):
            return p


def tidy_mp3(path):
    """iPhone Safari reads an mp3's length from its header. Files without one (like ElevenLabs downloads)
    show a length of under a second there and stop at once. Re-encode such files with a proper header."""
    if not path.endswith('.mp3'):
        return
    head = open(path, 'rb').read(400)
    if not head.startswith(b'ID3') and (b'Info' in head or b'Xing' in head):
        return
    tmp = os.path.join(tempfile.gettempdir(), 'haseela-voice.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', path, '-map', '0:a', '-map_metadata', '-1', '-c:a', 'libmp3lame',
                    '-b:a', '128k', '-ar', '44100', '-ac', '1', '-write_xing', '1', '-id3v2_version', '0', tmp], check=True)
    with open(tmp, 'rb') as src, open(path, 'wb') as dst:
        shutil.copyfileobj(src, dst)
    print(os.path.basename(path), ': header fixed for iPhone')


def pauses(path, db=-35):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', f'silencedetect=noise={db}dB:d=0.15', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    starts = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', out)]
    ends = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', out)]
    m = re.search(r'Duration: (\d+):(\d+):([\d.]+)', out)
    total = int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3])
    inner = [(s, e) for s, e in zip(starts, ends) if s > 0.05 and e < total - 0.05]
    lead = ends[0] if starts and starts[0] <= 0.05 else 0.0
    tail = starts[-1] if starts and len(ends) == len(starts) and ends[-1] >= total - 0.05 else total
    if len(starts) > len(ends):  # silence runs to the end of the file
        tail = starts[-1]
    return inner, total, lead, tail


def line_breaks(lines, gaps, lead, tail):
    """Choose one pause after each line but the last: close to where its share of the text ends, longer is better."""
    weight = [max(1, len(re.sub(r'[\W_]', '', l))) for l in lines]
    span, acc, expect = tail - lead, 0, []
    for w in weight[:-1]:
        acc += w
        expect.append(lead + span * acc / sum(weight))
    n, g = len(expect), len(gaps)
    if g < n:
        return None
    sigma = max(1.0, 0.6 * span / len(lines))
    cost = lambda k, j: (((gaps[j][0] + gaps[j][1]) / 2 - expect[k]) / sigma) ** 2 - 3.0 * min(gaps[j][1] - gaps[j][0], 1.0)
    INF = float('inf')
    best = [[INF] * g for _ in range(n)]
    back = [[-1] * g for _ in range(n)]
    for j in range(g):
        best[0][j] = cost(0, j)
    for k in range(1, n):
        low, at = INF, -1
        for j in range(g):
            if j > 0 and best[k - 1][j - 1] < low:
                low, at = best[k - 1][j - 1], j - 1
            if at >= 0:
                best[k][j], back[k][j] = low + cost(k, j), at
    j = min(range(g), key=lambda j: best[n - 1][j])
    picked = []
    for k in range(n - 1, -1, -1):
        picked.append(gaps[j])
        j = back[k][j]
    return picked[::-1]


def sync(name):
    html = os.path.join(REELS, name + '.html')
    audio = audio_for(name)
    if not audio:
        print(name, ': no audio, skipped')
        return
    tidy_mp3(audio)
    h = open(html, encoding='utf-8').read()
    subs = ''.join(re.findall(r'<div class="subs">(.*?)</div>', h, re.S))
    lines = [re.sub(r'<[^>]+>', '', t) for t in re.findall(r'<p[^>]*>(.*?)</p>', subs, re.S)]
    gaps, total, lead, tail = pauses(audio)
    picked = line_breaks(lines, gaps, lead, tail)
    if picked is None:
        print(name, f': found only {len(gaps)} pauses for {len(lines)} lines, leave a clear pause between lines and generate again')
        return
    marks = [0] + [max(s, e - 0.15) for s, e in picked] + [total]  # light the next line just before it is spoken
    ends = [s for s, e in picked] + [tail]  # where the voice stops at the end of each line
    ms = lambda x: int(round(x * 100)) * 10
    ds = iter((ms(b - a), ms(max(0.3, z - a))) for a, b, z in zip(marks, marks[1:], ends))

    def fix(block):
        return re.sub(r'<p(?: data-d="\d+")?(?: data-v="\d+")?(\s[^>]*)?>', lambda m: '<p data-d="%d" data-v="%d"%s>' % (next(ds) + (m.group(1) or '',)), block.group(0))
    open(html, 'w', encoding='utf-8').write(re.sub(r'<div class="subs">.*?</div>', fix, h, flags=re.S))
    print(name, f': {len(lines)} lines, {total:.1f}s')


names = sys.argv[1:] or sorted(os.path.splitext(os.path.basename(p))[0] for p in glob.glob(os.path.join(REELS, 'audio', '*.*')))
for nm in names:
    sync(nm)
