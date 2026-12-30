"""Make every reel's voice with ElevenLabs, straight into reels/audio/.

Run from the site folder:
    python tools/narration/generate_audio.py              -> all reels that have no voice yet
    python tools/narration/generate_audio.py --only DEMO-ch01
    python tools/narration/generate_audio.py --course DEMO   -> only these courses
    python tools/narration/generate_audio.py --force      -> remake files that already exist

The text comes from tools/narration/text/ (extract_text.py writes it from the reels).
The API key is read from the ELEVENLABS_API_KEY environment variable, or from tools/narration/.env
(a line ELEVENLABS_API_KEY=...). That file is ignored by git. Never put the key in this script.
After it finishes, run sync_audio.py so each reel follows its voice.
"""
import argparse, glob, json, os, sys, time, urllib.error, urllib.request

# ---- settings (change to match the voice you chose on ElevenLabs) ----
VOICE_ID = os.environ.get('ELEVENLABS_VOICE_ID', '')      # from the voice's page: "Copy voice ID"
MODEL_ID = os.environ.get('ELEVENLABS_MODEL_ID', 'eleven_v3')
STABILITY, SIMILARITY = 0.5, 0.75
OUTPUT = 'mp3_44100_128'
# ----------------------------------------------------------------------

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
TEXT = os.path.join(HERE, 'text')
AUDIO = os.path.join(ROOT, 'reels', 'audio')


def api_key():
    key = os.environ.get('ELEVENLABS_API_KEY', '').strip()
    env = os.path.join(HERE, '.env')
    if not key and os.path.exists(env):
        for line in open(env, encoding='utf-8'):
            k, _, v = line.partition('=')
            if k.strip() == 'ELEVENLABS_API_KEY':
                key = v.strip().strip('"\'')
            if k.strip() == 'ELEVENLABS_VOICE_ID' and not os.environ.get('ELEVENLABS_VOICE_ID'):
                global VOICE_ID
                VOICE_ID = v.strip().strip('"\'')
    return key


def speak(key, text):
    url = f'https://api.elevenlabs.io/v1/text-to-speech/{VOICE_ID}?output_format={OUTPUT}'
    body = json.dumps({'text': text, 'model_id': MODEL_ID,
                       'voice_settings': {'stability': STABILITY, 'similarity_boost': SIMILARITY}}).encode()
    req = urllib.request.Request(url, data=body, method='POST',
                                 headers={'xi-api-key': key, 'Content-Type': 'application/json', 'Accept': 'audio/mpeg'})
    with urllib.request.urlopen(req, timeout=180) as r:
        return r.read()


def remaining(key):
    """Characters left this month on the account, or None if the key may not read it."""
    req = urllib.request.Request('https://api.elevenlabs.io/v1/user/subscription', headers={'xi-api-key': key})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            sub = json.loads(r.read().decode())
        return max(0, int(sub['character_limit']) - int(sub['character_count'])), sub.get('next_character_count_reset_unix')
    except Exception:
        return None, None


def explain(err):
    try:
        detail = json.loads(err.read().decode()).get('detail')
        detail = detail.get('message') if isinstance(detail, dict) else detail
    except Exception:
        detail = ''
    if err.code == 401:
        return 'المفتاح غير صحيح أو انتهى. أنشئ مفتاحًا جديدًا من ElevenLabs. ' + str(detail or '')
    if err.code in (402, 429) or 'quota' in str(detail).lower():
        return 'الرصيد لا يكفي أو تجاوزت الحد. راجع الاشتراك في ElevenLabs. ' + str(detail or '')
    if err.code == 404:
        return 'رقم الصوت (Voice ID) غير صحيح. ' + str(detail or '')
    return f'خطأ {err.code}: {detail}'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', nargs='*', help='reel names like DEMO-ch01')
    ap.add_argument('--course', nargs='*', help='course codes like DEMO')
    ap.add_argument('--force', action='store_true', help='remake reels that already have a voice')
    ap.add_argument('--yes', action='store_true', help='do not ask before spending credits')
    a = ap.parse_args()

    key = api_key()
    if not key:
        sys.exit('لا يوجد مفتاح. ضع ELEVENLABS_API_KEY في متغيرات البيئة أو في tools/narration/.env')
    if not VOICE_ID:
        sys.exit('لا يوجد رقم صوت. ضع ELEVENLABS_VOICE_ID في متغيرات البيئة أو في tools/narration/.env')

    try:  # same order as data/courses.json
        order = [c['code'] for c in json.load(open(os.path.join(ROOT, 'data', 'courses.json'), encoding='utf-8'))['courses']]
    except Exception:
        order = []
    rank = lambda n: (order.index(n.split('-')[0]) if n.split('-')[0] in order else 99, n)
    names = sorted((os.path.basename(p)[:-4] for p in glob.glob(os.path.join(TEXT, '*.txt')) if not p.endswith('ALL.txt')), key=rank)
    if a.only:
        missing = [n for n in a.only if n not in names]
        if missing:
            sys.exit('لا يوجد نص لـ: ' + ', '.join(missing))
        names = a.only
    if a.course:
        names = [n for n in names if n.split('-')[0].upper() in [c.upper() for c in a.course]]
    exists = lambda n: any(os.path.exists(os.path.join(AUDIO, n + e)) for e in ('.mp3', '.m4a'))
    todo = [n for n in names if a.force or not exists(n)]
    if not todo:
        print('كل الريلز المطلوبة لها صوت. استخدم --force لإعادة التوليد.'); return

    texts = {n: open(os.path.join(TEXT, n + '.txt'), encoding='utf-8').read().strip() for n in todo}
    chars = sum(len(t) for t in texts.values())
    print(f'{len(todo)} ريل، تحتاج تقريبًا {chars:,} حرف.')
    left, reset = remaining(key)
    if left is None:
        print('لم أستطع قراءة رصيدك (فعّل صلاحية User للمفتاح لتظهر). سيتوقف التوليد إذا انتهى الرصيد.')
    else:
        when = time.strftime(' (يتجدد %Y-%m-%d)', time.localtime(reset)) if reset else ''
        print(f'رصيدك المتبقي: {left:,} حرف{when}.')
        if left < chars:
            fit, c = [], 0
            for n in todo:
                if c + len(texts[n]) > left: break
                fit.append(n); c += len(texts[n])
            print(f'الرصيد يكفي {len(fit)} من {len(todo)} ريل. سيتوقف قبل أن ينتهي.')
    if not a.yes and input('أكمل؟ (y/n) ').strip().lower() not in ('y', 'yes', 'نعم'):
        print('لم يتم شيء.'); return

    os.makedirs(AUDIO, exist_ok=True)
    done = 0
    for i, n in enumerate(todo, 1):
        if left is not None and len(texts[n]) > left:
            rest = todo[i - 1:]
            print(f'\nتوقف: الرصيد المتبقي {left:,} حرف لا يكفي لـ {n}.')
            print('الريلز الباقية (' + str(len(rest)) + '): ' + ' '.join(rest))
            break
        print(f'[{i}/{len(todo)}] {n} ...', end=' ', flush=True)
        for attempt in range(3):
            try:
                data = speak(key, texts[n]); break
            except urllib.error.HTTPError as e:
                if e.code in (429, 500, 502, 503) and attempt < 2 and e.code != 402:
                    time.sleep(10 * (attempt + 1)); continue
                print(); sys.exit(explain(e) + f'\nتم {done} ريل قبل التوقف. شغّله مرة ثانية ويكمل من حيث وقف.')
            except urllib.error.URLError as e:
                if attempt < 2:
                    time.sleep(5); continue
                print(); sys.exit(f'مشكلة في الاتصال: {e.reason}\nتم {done} ريل قبل التوقف.')
        open(os.path.join(AUDIO, n + '.mp3'), 'wb').write(data)
        done += 1
        if left is not None:
            left -= len(texts[n])
        print('تم')
    print(f'\nانتهى: {done} ريل. الآن شغّل: python tools/narration/sync_audio.py')


if __name__ == '__main__':
    main()
