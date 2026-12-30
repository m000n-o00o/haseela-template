"""Write each reel's spoken lines to tools/narration/text/<REEL>.txt, one line per sentence with an empty line between them.

Run from the site folder:  python tools/narration/extract_text.py [DEMO-ch01 ...]     (default: every reel)
The text is read from the reel itself, so run it again after changing a reel's wording, before generate_audio.py.
"""
import glob, html, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REELS = os.path.join(os.path.dirname(os.path.dirname(HERE)), 'reels')
names = sys.argv[1:] or sorted(os.path.basename(p)[:-5] for p in glob.glob(os.path.join(REELS, '*-ch*.html')))
os.makedirs(os.path.join(HERE, 'text'), exist_ok=True)
for n in names:
    page = open(os.path.join(REELS, n + '.html'), encoding='utf-8').read()
    subs = ''.join(re.findall(r'<div class="subs">(.*?)</div>', page, re.S))
    lines = [html.unescape(re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', t))).strip() for t in re.findall(r'<p[^>]*>(.*?)</p>', subs, re.S)]
    open(os.path.join(HERE, 'text', n + '.txt'), 'w', encoding='utf-8').write('\n\n'.join(lines) + '\n')
    print(f'{n}: {len(lines)} lines')
