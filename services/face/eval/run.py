"""Test harness (workstream face §1). Run it on the team's own photos before choosing FACE_THRESHOLD.

    python eval/run.py --dir eval

Expects, inside --dir:
    refs/<person>/*.jpg     3 selfies per person, exactly one face each
    event/*                 concert-style photos and videos (videos are sampled at 2 fps)
    truth.csv               header "file,people"; people separated by ";" (empty = none of the enrolled people)
Writes report.html next to them and prints the suggested threshold.
"""
import argparse
import base64
import csv
import html
import os
import sys

import cv2

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from pipeline import Pipeline, similarity, video_frames  # noqa: E402

PHOTO = (".jpg", ".jpeg", ".png")
VIDEO = (".mp4", ".mov", ".m4v")


def thumb(img) -> str:
    h, w = img.shape[:2]
    s = 160 / max(h, w)
    data = cv2.imencode(".jpg", cv2.resize(img, (max(1, round(w * s)), max(1, round(h * s)))), [cv2.IMWRITE_JPEG_QUALITY, 70])[1]
    return "data:image/jpeg;base64," + base64.b64encode(data).decode()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", default=os.path.dirname(__file__))
    args = ap.parse_args()
    pipe = Pipeline()
    problems, refs = [], {}

    refs_dir = os.path.join(args.dir, "refs")
    for person in sorted(os.listdir(refs_dir)) if os.path.isdir(refs_dir) else []:
        folder = os.path.join(refs_dir, person)
        if not os.path.isdir(folder):
            continue
        for name in sorted(os.listdir(folder)):
            if not name.lower().endswith(PHOTO):
                continue
            img = cv2.imread(os.path.join(folder, name))
            face, problem = pipe.enrol_check(img) if img is not None else (None, "could not read the file")
            if problem:
                problems.append(f"refs/{person}/{name}: {problem}")
            else:
                refs.setdefault(person, []).append(face.embedding)
    if not refs:
        print("No usable reference photos. Put 3 selfies per person in refs/<person>/.")
        for p in problems:
            print("  " + p)
        return 1

    truth = {}
    truth_path = os.path.join(args.dir, "truth.csv")
    if os.path.exists(truth_path):
        with open(truth_path, newline="", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                truth[row["file"].strip()] = {p.strip() for p in (row.get("people") or "").split(";") if p.strip()}

    # max score per person per file
    rows, event_dir = [], os.path.join(args.dir, "event")
    for name in sorted(os.listdir(event_dir)) if os.path.isdir(event_dir) else []:
        path, low = os.path.join(event_dir, name), name.lower()
        if low.endswith(PHOTO):
            img = cv2.imread(path)
            frames = [(0.0, img)] if img is not None else []
        elif low.endswith(VIDEO):
            frames = video_frames(path, 2.0)
        else:
            continue
        best, shot, faces = {p: -1.0 for p in refs}, None, 0
        for _, frame in frames:
            shot = frame if shot is None else shot
            for face in pipe.faces(frame):
                faces += 1
                for person, embs in refs.items():
                    best[person] = max(best[person], max(similarity(face.embedding, e) for e in embs))
        rows.append({"file": name, "faces": faces, "best": best, "thumb": thumb(shot) if shot is not None else ""})

    pos = [(r["best"][p], r["file"], p) for r in rows for p in refs if r["file"] in truth and p in truth[r["file"]]]
    neg = [(r["best"][p], r["file"], p) for r in rows for p in refs if r["file"] in truth and p not in truth[r["file"]] and r["best"][p] >= 0]
    verdict, threshold = "No truth.csv rows matched the files in event/: nothing to judge.", None
    if pos and neg:
        lo, hi = min(s for s, _, _ in pos), max(s for s, _, _ in neg)
        if lo > hi:
            threshold = round((lo + hi) / 2, 3)
            verdict = f"SEPARABLE. Lowest true match {lo:.3f}, highest non-match {hi:.3f}, gap {lo - hi:.3f}. " + \
                      ("Safe to ship." if lo - hi >= 0.10 else "Gap under 0.10: not safe to ship; reshoot the selfies or the hard photos.")
        else:
            def f1(t):
                tp = sum(s >= t for s, _, _ in pos); fp = sum(s >= t for s, _, _ in neg); fn = len(pos) - tp
                return 2 * tp / (2 * tp + fp + fn) if tp else 0.0
            threshold = max((round(0.10 + i * 0.005, 3) for i in range(171)), key=f1)
            verdict = f"NOT SEPARABLE. Lowest true match {lo:.3f} is under the highest non-match {hi:.3f}. Best F1 {f1(threshold):.2f} at {threshold}. Do not ship on this."
    elif pos:
        verdict = "Only true matches in truth.csv: add photos without the enrolled people."

    cells = "".join(
        f"<tr><td><img src='{r['thumb']}'></td><td>{html.escape(r['file'])}</td><td>{r['faces']}</td>" +
        "".join(
            "<td class='{}'>{}</td>".format(
                "" if r["file"] not in truth else ("yes" if p in truth[r["file"]] else "no"), "–" if r["best"][p] < 0 else f"{r['best'][p]:.3f}")
            for p in refs) + "</tr>"
        for r in rows)
    with open(os.path.join(args.dir, "report.html"), "w", encoding="utf-8") as f:
        f.write(
            "<meta charset='utf-8'><title>Face harness</title><style>body{font:14px system-ui;margin:24px}td,th{padding:4px 10px;border-bottom:1px solid #ddd;text-align:left}"
            ".yes{background:#d9f2e0}.no{background:#f6f6f6}img{max-height:90px}</style>"
            f"<h1>SFace + YuNet</h1><p><b>{html.escape(verdict)}</b></p><p>Suggested FACE_THRESHOLD: <b>{threshold}</b>. Green cells are people truth.csv says are in the file.</p>"
            + ("<p>Reference problems:<br>" + "<br>".join(html.escape(p) for p in problems) + "</p>" if problems else "")
            + "<table><tr><th></th><th>File</th><th>Faces</th>" + "".join(f"<th>{html.escape(p)}</th>" for p in refs) + "</tr>" + cells + "</table>")
    for p in problems:
        print("reference problem: " + p)
    print(f"model: sface · people: {len(refs)} · files: {len(rows)}")
    print(verdict)
    print(f"FACE_MODEL=sface FACE_THRESHOLD={threshold}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
