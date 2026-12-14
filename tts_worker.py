import sys, json, base64, asyncio
import edge_tts

def synth(text, voice, rate):
    async def run():
        parts = []
        async for chunk in edge_tts.Communicate(text, voice, rate=rate).stream():
            if chunk.get('type') == 'audio' and chunk.get('data'):
                parts.append(chunk['data'])
        return b''.join(parts)
    return asyncio.run(run())

for line in sys.stdin:
    line = line.strip()
    if not line:
        continue
    try:
        req = json.loads(line)
    except Exception as error:
        sys.stdout.write(json.dumps({'id': None, 'error': 'bad-json'}) + '\n'); sys.stdout.flush(); continue
    rid = req.get('id')
    if req.get('ping'):
        sys.stdout.write(json.dumps({'id': rid, 'ready': True}) + '\n'); sys.stdout.flush(); continue
    try:
        audio = synth(str(req.get('text', '')), str(req.get('voice') or 'zh-CN-XiaoxiaoNeural'), str(req.get('rate') or '+0%'))
        if not audio:
            raise RuntimeError('empty-audio')
        sys.stdout.write(json.dumps({'id': rid, 'audio': base64.b64encode(audio).decode(), 'engine': 'edge'}) + '\n')
    except Exception as error:
        sys.stdout.write(json.dumps({'id': rid, 'error': str(error)[:300]}) + '\n')
    sys.stdout.flush()