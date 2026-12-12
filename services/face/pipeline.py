"""Face pipeline shared by the service and the test harness.

Models: OpenCV Zoo YuNet (detector, MIT) and SFace (recognizer, Apache-2.0). Nothing from InsightFace.
"""
import os
import urllib.request
from dataclasses import dataclass

import cv2
import numpy as np

ZOO = "https://github.com/opencv/opencv_zoo/raw/main/models"
MODELS = {
    "yunet": f"{ZOO}/face_detection_yunet/face_detection_yunet_2023mar.onnx",
    "sface": f"{ZOO}/face_recognition_sface/face_recognition_sface_2021dec.onnx",
    # Optional second recognizer, Apache-2.0. Fetched only when FACE_MODEL / the harness asks for it.
    "auraface": "https://huggingface.co/fal/AuraFace-v1/resolve/main/glintr100.onnx",
}
DIMS = {"sface": 128, "auraface": 512}
# Where the five landmarks sit in a 112 px aligned face (the usual ArcFace layout). YuNet gives them in this order.
ARC_112 = np.array([[38.2946, 51.6963], [73.5318, 51.5014], [56.0252, 71.7366], [41.5493, 92.3655], [70.7299, 92.2041]], dtype=np.float32)
MODEL_DIR = os.environ.get("FACE_MODEL_DIR", os.path.join(os.path.dirname(__file__), "models"))

MAX_SIDE = 2400        # longest side after resize
MIN_FACE = 60          # px wide, in the photo's own pixels
MIN_BLUR = 40.0        # variance of the Laplacian on the face crop
ENROL_MIN_FACE = 120


def model_path(name: str) -> str:
    """Path of a model file, downloading it on first use (at image build time in Docker)."""
    os.makedirs(MODEL_DIR, exist_ok=True)
    path = os.path.join(MODEL_DIR, os.path.basename(MODELS[name]))
    if not os.path.exists(path) or os.path.getsize(path) < 100_000:
        urllib.request.urlretrieve(MODELS[name], path)
    return path


@dataclass
class Face:
    box: tuple          # x, y, w, h in the resized image
    scale: float        # resized / original
    det_score: float
    blur: float
    embeddings: dict    # model name → L2-normalised vector (128 for sface, 512 for auraface); empty if not usable
    primary: str = "sface"
    row: object = None  # the detector row in the photo's own pixels, kept so a second model can embed the face later

    @property
    def embedding(self):
        return self.embeddings.get(self.primary)

    @property
    def width(self) -> float:
        return self.box[2]

    def original_box(self) -> list:
        return [round(float(v) / self.scale) for v in self.box]


class Pipeline:
    def __init__(self, models: tuple = ("sface",)) -> None:
        unknown = [m for m in models if m not in DIMS]
        if unknown or not models:
            raise ValueError(f"unknown face model: {unknown}")
        self.models = tuple(models)
        self.detector = cv2.FaceDetectorYN.create(model_path("yunet"), "", (320, 320), 0.6, 0.3, 5000)
        self.recognizer = cv2.FaceRecognizerSF.create(model_path("sface"), "") if "sface" in models else None
        self.aura = None
        if "auraface" in models:
            import onnxruntime as ort  # only needed for this model
            self.aura = ort.InferenceSession(model_path("auraface"), providers=["CPUExecutionProvider"])

    def embed(self, img: np.ndarray, row: np.ndarray, models: tuple | None = None) -> dict:
        """Embeddings of one face for `models` (default: every loaded model). `img` is the full-size photo."""
        want = self.models if models is None else models
        out = {}
        if self.recognizer is not None and "sface" in want:
            out["sface"] = self.recognizer.feature(self.recognizer.alignCrop(img, row)).flatten().astype(np.float32)
        if self.aura is not None and "auraface" in want:
            m, _ = cv2.estimateAffinePartial2D(row[4:14].reshape(5, 2).astype(np.float32), ARC_112, method=cv2.LMEDS)
            if m is not None:
                crop = cv2.cvtColor(cv2.warpAffine(img, m, (112, 112)), cv2.COLOR_BGR2RGB).astype(np.float32)
                blob = ((crop - 127.5) / 127.5).transpose(2, 0, 1)[None]
                out["auraface"] = self.aura.run(None, {self.aura.get_inputs()[0].name: blob})[0].flatten().astype(np.float32)
        return {k: v / (np.linalg.norm(v) + 1e-9) for k, v in out.items()}

    @staticmethod
    def resize(img: np.ndarray):
        h, w = img.shape[:2]
        scale = min(1.0, MAX_SIDE / max(h, w))
        if scale < 1.0:
            img = cv2.resize(img, (round(w * scale), round(h * scale)), interpolation=cv2.INTER_AREA)
        return img, scale

    def faces(self, img: np.ndarray, min_face: int = MIN_FACE, min_blur: float = MIN_BLUR, keep_all: bool = False,
              models: tuple | None = None) -> list:
        """Faces in a BGR image that are large and sharp enough to compare. `keep_all` also returns the rejected ones.

        Detection runs on a copy no longer than MAX_SIDE. Size is judged in the photo's own pixels and the face is
        cut from the full-size photo, so a wide 12 MP group shot does not lose its faces to the resize.
        """
        want = self.models if models is None else models
        full = img
        img, scale = self.resize(full)
        h, w = img.shape[:2]
        self.detector.setInputSize((w, h))
        _, found = self.detector.detect(img)
        out = []
        for row in found if found is not None else []:
            x, y, fw, fh = [float(v) for v in row[:4]]
            x0, y0 = max(0, int(x)), max(0, int(y))
            crop = img[y0:min(h, int(y + fh)), x0:min(w, int(x + fw))]
            blur = float(cv2.Laplacian(cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY), cv2.CV_64F).var()) if crop.size else 0.0
            usable = fw / scale >= min_face and blur >= min_blur
            if not usable and not keep_all:
                continue
            emb = {}
            at_full = row.copy()
            at_full[:14] = row[:14] / scale
            if usable:
                emb = self.embed(full, at_full, want)
            if usable and len(emb) < len(want) and not keep_all:
                continue
            out.append(Face((x, y, fw, fh), scale, float(row[14]), blur, emb, want[0], at_full))
        return out

    def enrol_check(self, img: np.ndarray):
        """One clear face, or a sentence a fan understands."""
        found = self.faces(img, min_face=0, min_blur=0.0, keep_all=True)
        if not found:
            return None, "No face found — face the camera in good light"
        if len(found) > 1:
            return None, "Two faces in the photo — take it alone"
        f = found[0]
        if f.width / f.scale < ENROL_MIN_FACE:
            return None, "Face too small — move closer"
        if f.blur < MIN_BLUR or len(f.embeddings) < len(self.models):
            return None, "Too dark or blurry — try again in better light"
        return f, None


def similarity(a: np.ndarray, b: np.ndarray) -> float:
    return float(np.dot(a, b))


def decode(data: bytes):
    return cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)


def video_frames(path: str, fps: float = 2.0):
    """Yields (seconds, frame) sampled at about `fps` frames per second."""
    cap = cv2.VideoCapture(path)
    native = cap.get(cv2.CAP_PROP_FPS) or 25.0
    step = max(1, round(native / fps))
    i = 0
    while True:
        ok = cap.grab()
        if not ok:
            break
        if i % step == 0:
            ok, frame = cap.retrieve()
            if ok:
                yield i / native, frame
        i += 1
    cap.release()


def exact_edges(path: str, a: float, b: float, seen_start, seen_end, fps: float = 2.0):
    """Sharpens a segment found on sampled frames to the frame.

    `a` and `b` are the first and last sampled times where the fan was matched. The true first frame lies somewhere
    in the sampling step before `a`, the true last one in the step after `b`; a binary search over those few frames
    (about four looks per edge) finds them. `seen_start(frame)` / `seen_end(frame)` say whether the fan is matched
    in a frame near that edge.
    Returns (start, end) in seconds: the start of the first matched frame and the end of the last one.
    """
    cap = cv2.VideoCapture(path)
    native = cap.get(cv2.CAP_PROP_FPS) or 25.0
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    step = max(1, round(native / fps))

    frames: dict = {}

    def load(lo: int, hi: int) -> None:
        """Reads frames lo..hi in one go: one seek and a sequential decode is far cheaper than a seek per frame."""
        cap.set(cv2.CAP_PROP_POS_FRAMES, max(0, lo))
        for i in range(max(0, lo), hi + 1):
            ok, frame = cap.read()
            if not ok:
                break
            frames[i] = frame

    seen = seen_start

    def match_at(i: int) -> bool:
        return i in frames and bool(seen(frames[i]))

    def search(known: int, limit: int) -> int:
        """Furthest matched frame from `known` (matched) towards `limit` (not matched, or outside the video)."""
        while abs(known - limit) > 1:
            mid = (known + limit) // 2
            if match_at(mid):
                known = mid
            else:
                limit = mid
        return known

    first, last = round(a * native), round(b * native)
    load(first - step + 1, first - 1)
    first = search(first, max(-1, first - step))
    frames.clear()
    seen = seen_end
    load(last + 1, last + step - 1)
    last = search(last, min(total if total else last + step, last + step))
    cap.release()
    return first / native, (last + 1) / native


def ahead(items, size: int = 8):
    """Runs a generator in its own thread, a few items ahead, so decoding a video overlaps with looking at its frames."""
    import queue
    import threading
    q: queue.Queue = queue.Queue(maxsize=size)
    end = object()

    def fill():
        try:
            for item in items:
                q.put(item)
        finally:
            q.put(end)

    threading.Thread(target=fill, daemon=True).start()
    while True:
        item = q.get()
        if item is end:
            return
        yield item


def segments(times: list, gap: float = 2.0, pad: float = 2.0, total: float | None = None) -> list:
    """Matched frame times → padded (start, end) segments; frames less than `gap` seconds apart belong together."""
    out = []
    for t in sorted(times):
        if out and t - out[-1][1] < gap:
            out[-1][1] = t
        else:
            out.append([t, t])
    return [(max(0.0, a - pad), b + pad if total is None else min(total, b + pad)) for a, b in out]
