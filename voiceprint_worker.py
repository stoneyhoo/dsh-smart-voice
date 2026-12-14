import base64, io, json, os, sys, wave
import numpy as np
import sherpa_onnx

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL = os.path.join(HERE, 'models', 'campplus.onnx')
DATA_DIR = os.environ.get('VOICE_ASSISTANT_DATA') or os.path.join(os.path.expanduser('~'), '.dsh', 'plugin-data', 'dsh-voice-assistant')
PROFILE = os.path.join(DATA_DIR, 'voiceprint', 'profile.json')

def log(message):
    sys.stderr.write(str(message) + '\n')
    sys.stderr.flush()

cfg = sherpa_onnx.SpeakerEmbeddingExtractorConfig(model=MODEL, num_threads=1, debug=False, provider='cpu')
extractor = sherpa_onnx.SpeakerEmbeddingExtractor(cfg)
centroid = None
try:
    profile = json.load(open(PROFILE, encoding='utf-8'))
    if profile.get('centroid'):
        centroid = np.array(profile['centroid'], dtype=np.float32)
        centroid = centroid / np.linalg.norm(centroid)
except Exception as error:
    log('profile-load-failed ' + str(error))
log('ready dim=' + str(extractor.dim) + ' enrolled=' + str(centroid is not None))

def embed(samples, rate):
    stream = extractor.create_stream()
    stream.accept_waveform(rate, samples)
    stream.input_finished()
    vector = np.array(extractor.compute(stream), dtype=np.float32)
    norm = np.linalg.norm(vector)
    return vector / norm if norm > 0 else vector

def handle(request):
    if request.get('ping'):
        return {'id': request.get('id'), 'ready': True, 'enrolled': centroid is not None}
    if centroid is None:
        return {'id': request.get('id'), 'error': 'not-enrolled'}
    raw = base64.b64decode(request['wavBase64'])
    with wave.open(io.BytesIO(raw), 'rb') as reader:
        rate = reader.getframerate()
        frames = reader.getnframes()
        data = reader.readframes(frames)
    samples = np.frombuffer(data, dtype=np.int16).astype(np.float32) / 32768.0
    duration = frames / float(rate)
    vector = embed(samples, rate)
    score = float(np.dot(vector, centroid))
    return {'id': request.get('id'), 'score': round(score, 4), 'duration': round(duration, 2)}

for line in sys.stdin:
    line = line.strip()
    if not line:
        continue
    try:
        request = json.loads(line)
        response = handle(request)
    except Exception as error:
        response = {'id': None, 'error': str(error)}
    sys.stdout.write(json.dumps(response) + '\n')
    sys.stdout.flush()