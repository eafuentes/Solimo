"""Record every Kaiten sentence with ElevenLabs. Resumable: existing files are skipped.

usage (from the repo root):
  set -a; source .env.voice; set +a
  node scripts/voice/inventory.mjs     # what Kaiten says -> scripts/voice/lines.json
  python3 scripts/voice/record.py      # record what's missing -> assets/voice/kaiten
  python3 scripts/voice/make-map.py    # -> src/lib/kaitenVoice.generated.ts
Key from the ELEVENLABS_API_KEY environment variable (never printed, never in the app).
"""
import concurrent.futures as cf
import hashlib
import json
import os
import sys
import time
import urllib.error
import urllib.request

VOICE = 'Ke48uAiVVsH3M4p3eph9'  # Mark - Eager & Bright
FORMAT = 'mp3_22050_32'
SETTINGS = {
    'calm': {'stability': 0.75, 'similarity_boost': 0.8, 'style': 0.0, 'speed': 0.9},
    'praise': {'stability': 0.3, 'similarity_boost': 0.8, 'style': 0.6, 'speed': 1.0},
}
KEY = os.environ['ELEVENLABS_API_KEY']
HERE = os.path.dirname(os.path.abspath(__file__))
lines = json.load(open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'lines.json')))
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '../../assets/voice/kaiten')
os.makedirs(out, exist_ok=True)


def fname(key):
    return hashlib.sha1(key.encode()).hexdigest()[:12] + '.mp3'


stop = False


def one(e):
    global stop
    path = os.path.join(out, fname(e['key']))
    if os.path.exists(path) and os.path.getsize(path) > 500:
        return 'skip'
    body = json.dumps({
        'text': e['text'],
        'model_id': 'eleven_multilingual_v2',
        'voice_settings': SETTINGS[e['mood']],
    }).encode()
    for attempt in range(6):
        if stop:
            return 'stopped'
        req = urllib.request.Request(
            f'https://api.elevenlabs.io/v1/text-to-speech/{VOICE}?output_format={FORMAT}',
            data=body, method='POST',
            headers={'xi-api-key': KEY, 'Content-Type': 'application/json'})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
            tmp = path + '.part'
            open(tmp, 'wb').write(data)
            os.replace(tmp, path)
            return 'ok'
        except urllib.error.HTTPError as err:
            msg = err.read()[:300].decode(errors='replace')
            if err.code == 429 or err.code >= 500:
                if 'quota' in msg:
                    stop = True
                    return 'QUOTA ' + msg
                time.sleep(2 * (attempt + 1))
                continue
            if 'quota' in msg:
                stop = True
            return f'ERR {err.code} {msg}'
        except Exception as ex:  # network hiccup
            time.sleep(2 * (attempt + 1))
            last = str(ex)
    return 'FAIL ' + locals().get('last', '')


done = 0
counts = {}
with cf.ThreadPoolExecutor(4) as ex:
    for e, res in zip(lines, ex.map(one, lines)):
        done += 1
        kind = res.split(' ')[0]
        counts[kind] = counts.get(kind, 0) + 1
        if kind not in ('ok', 'skip'):
            print('!!', res, '|', e['text'], flush=True)
        if done % 200 == 0:
            print(done, '/', len(lines), counts, flush=True)
print('DONE', counts, flush=True)
