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
}
MODEL_DIR = os.environ.get("FACE_MODEL_DIR", os.path.join(os.path.dirname(__file__), "models"))

MAX_SIDE = 2400        # longest side after resize
MIN_FACE = 60          # px wide, in the resized image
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
    embedding: np.ndarray  # L2-normalised, 128 values

    @property
    def width(self) -> float:
        return self.box[2]

    def original_box(self) -> list:
        return [round(float(v) / self.scale) for v in self.box]


class Pipeline:
    def __init__(self) -> None:
        self.detector = cv2.FaceDetectorYN.create(model_path("yunet"), "", (320, 320), 0.6, 0.3, 5000)
        self.recognizer = cv2.FaceRecognizerSF.create(model_path("sface"), "")

    @staticmethod
    def resize(img: np.ndarray):
        h, w = img.shape[:2]
        scale = min(1.0, MAX_SIDE / max(h, w))
        if scale < 1.0:
            img = cv2.resize(img, (round(w * scale), round(h * scale)), interpolation=cv2.INTER_AREA)
        return img, scale

    def faces(self, img: np.ndarray, min_face: int = MIN_FACE, min_blur: float = MIN_BLUR, keep_all: bool = False) -> list:
        """Faces in a BGR image that are large and sharp enough to compare. `keep_all` also returns the rejected ones."""
        img, scale = self.resize(img)
        h, w = img.shape[:2]
        self.detector.setInputSize((w, h))
        _, found = self.detector.detect(img)
        out = []
        for row in found if found is not None else []:
            x, y, fw, fh = [float(v) for v in row[:4]]
            x0, y0 = max(0, int(x)), max(0, int(y))
            crop = img[y0:min(h, int(y + fh)), x0:min(w, int(x + fw))]
            blur = float(cv2.Laplacian(cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY), cv2.CV_64F).var()) if crop.size else 0.0
            usable = fw >= min_face and blur >= min_blur
            if not usable and not keep_all:
                continue
            emb = None
            if usable:
                feat = self.recognizer.feature(self.recognizer.alignCrop(img, row)).flatten().astype(np.float32)
                emb = feat / (np.linalg.norm(feat) + 1e-9)
            out.append(Face((x, y, fw, fh), scale, float(row[14]), blur, emb))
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
        if f.blur < MIN_BLUR or f.embedding is None:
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


def segments(times: list, gap: float = 2.0, pad: float = 2.0, total: float | None = None) -> list:
    """Matched frame times → padded (start, end) segments; frames less than `gap` seconds apart belong together."""
    out = []
    for t in sorted(times):
        if out and t - out[-1][1] < gap:
            out[-1][1] = t
        else:
            out.append([t, t])
    return [(max(0.0, a - pad), b + pad if total is None else min(total, b + pad)) for a, b in out]
