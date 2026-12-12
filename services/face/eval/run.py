"""Face test harness: picks FACE_MODEL and FACE_THRESHOLD from the team's own photos.

    python eval/run.py --dir <folder> [--models sface,auraface]

<folder>/refs/<person>/*.jpg   3 selfies per person, exactly one face each
<folder>/event/*               concert-style photos and clips (clips are sampled at 2 frames a second)
<folder>/truth.csv             file,people   (people separated by ';', empty when none of the enrolled people is in it)

Writes <folder>/report.html (thumbnails inside, never committed) and <folder>/report.json (numbers only).
Uses the same pipeline as the service: YuNet detect, size and blur gates, SFace (and optionally AuraFace) embeddings.
"""
import argparse
import base64
import csv
import html
import json
import os
import subprocess
import sys
import tempfile
import time

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from pipeline import ENROL_MIN_FACE, MIN_BLUR, MIN_FACE, Pipeline, similarity, video_frames  # noqa: E402

PHOTO = {".jpg", ".jpeg", ".png", ".heic", ".heif", ".avif", ".webp"}
VIDEO = {".mp4", ".mov", ".m4v"}
SAFE_GAP = 0.10


def load(path: str):
    """A BGR image, judged by its content and not its extension. What OpenCV cannot read (HEIC, AVIF) goes through macOS `sips`."""
    img = cv2.imdecode(np.fromfile(path, np.uint8), cv2.IMREAD_COLOR)
    if img is not None:
        return img
    with tempfile.TemporaryDirectory() as tmp:
        out = os.path.join(tmp, "x.jpg")
        if subprocess.run(["sips", "-s", "format", "jpeg", "-s", "formatOptions", "95", path, "--out", out], capture_output=True).returncode != 0:
            return None
        return cv2.imread(out)


def listing(folder: str, kinds: set) -> list:
    if not os.path.isdir(folder):
        return []
    return sorted(f for f in os.listdir(folder) if os.path.splitext(f)[1].lower() in kinds and not f.startswith("."))


def read_truth(path: str) -> dict:
    out = {}
    with open(path, newline="", encoding="utf-8-sig") as f:
        for row in csv.reader(f):
            if not row or row[0].strip().lower() == "file" or not row[0].strip():
                continue
            out[row[0].strip()] = {p.strip() for p in (row[1] if len(row) > 1 else "").split(";") if p.strip()}
    return out


def jpeg_b64(img, width: int) -> str:
    h, w = img.shape[:2]
    if w > width:
        img = cv2.resize(img, (width, round(h * width / w)), interpolation=cv2.INTER_AREA)
    return base64.b64encode(cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 70])[1].tobytes()).decode()


def analyse(pairs: list) -> dict:
    """pairs: (file, person, score or None, should_match). None = no usable face to compare (never a match)."""
    pos = [s for _, _, s, m in pairs if m and s is not None]
    missed = [(f, p) for f, p, s, m in pairs if m and s is None]
    neg = [s for _, _, s, m in pairs if not m and s is not None]
    out = {"positives": len(pos) + len(missed), "positivesScored": len(pos), "missedNoUsableFace": [f"{f} ({p})" for f, p in missed],
           "negativesScored": len(neg), "minMatch": min(pos) if pos else None, "maxNonMatch": max(neg) if neg else None,
           "separable": False, "gap": None, "threshold": None, "thresholdFrom": None, "safeToShip": False}
    if not pos or not neg:
        out["note"] = "Not enough data: needs at least one scored match and one scored non-match."
        return out
    gap = min(pos) - max(neg)
    out["gap"] = round(gap, 4)
    out["separable"] = gap > 0
    if gap > 0:
        out["threshold"], out["thresholdFrom"] = round((min(pos) + max(neg)) / 2, 3), "midpoint of the gap"
    else:
        best = (-1.0, None)
        for t in np.arange(0.10, 0.951, 0.01):
            tp, fp = sum(s >= t for s in pos), sum(s >= t for s in neg)
            fn = len(pos) - tp + len(missed)
            f1 = 2 * tp / (2 * tp + fp + fn) if tp else 0.0
            if f1 > best[0]:
                best = (f1, float(t))
        out["threshold"], out["thresholdFrom"], out["bestF1"] = round(best[1], 2), "best F1 (not separable)", round(best[0], 3)
    t = out["threshold"]
    out["falseMatchesAtThreshold"] = [f"{f} ({p}) {s:.3f}" for f, p, s, m in pairs if not m and s is not None and s >= t]
    out["missedAtThreshold"] = [f"{f} ({p}) {s:.3f}" for f, p, s, m in pairs if m and s is not None and s < t]
    out["safeToShip"] = bool(out["separable"] and gap >= SAFE_GAP)
    return out


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dir", "--data", dest="data", default=os.path.dirname(os.path.abspath(__file__)), help="folder with refs/, event/ and truth.csv")
    ap.add_argument("--models", default="sface", help="sface, auraface or both separated by a comma")
    args = ap.parse_args()
    models = tuple(m.strip() for m in args.models.split(",") if m.strip())
    refs_dir, event_dir, truth_path = (os.path.join(args.data, x) for x in ("refs", "event", "truth.csv"))
    problems = []
    for need in (refs_dir, event_dir, truth_path):
        if not os.path.exists(need):
            problems.append(f"missing: {need}")
    if problems:
        print("\n".join(problems), file=sys.stderr)
        return 2

    started = time.time()
    pipe = Pipeline(models)   # downloads the models on first run

    # ---- enrol: exactly one face per selfie, with the same gate a fan gets in the app
    refs: dict = {}        # person → [Face]
    ref_rows = []
    for person in sorted(d for d in os.listdir(refs_dir) if os.path.isdir(os.path.join(refs_dir, d)) and not d.startswith(".")):
        for name in listing(os.path.join(refs_dir, person), PHOTO):
            img = load(os.path.join(refs_dir, person, name))
            if img is None:
                problems.append(f"refs/{person}/{name}: could not be read")
                continue
            found = pipe.faces(img, min_face=0, min_blur=0.0, keep_all=True)
            face, problem = pipe.enrol_check(img)
            if len(found) != 1:
                problem = f"{len(found)} faces found, a selfie needs exactly one"
            if problem:
                problems.append(f"refs/{person}/{name}: {problem}")
            else:
                refs.setdefault(person, []).append(face)
            ref_rows.append({"person": person, "file": name, "ok": not problem, "problem": problem,
                             "faceWidth": round(found[0].width / found[0].scale) if len(found) == 1 else None,
                             "blur": round(found[0].blur, 1) if len(found) == 1 else None,
                             "thumb": jpeg_b64(pipe.resize(img)[0], 120)})
        if len(refs.get(person, [])) != 3:
            problems.append(f"refs/{person}: {len(refs.get(person, []))} usable selfies, 3 expected")
    people = sorted(refs)
    if not people:
        print("No usable reference selfies.\n" + "\n".join(problems), file=sys.stderr)
        return 2

    # ---- event media
    truth = read_truth(truth_path)
    files = listing(event_dir, PHOTO | VIDEO)
    for f in files:
        if f not in truth:
            problems.append(f"event/{f}: not in truth.csv (counted as: none of the enrolled people)")
    for f, who in truth.items():
        if f not in files:
            problems.append(f"truth.csv: {f} is not in event/")
        for p in who - set(people):
            problems.append(f"truth.csv: {f} names '{p}', who has no usable reference selfies")

    def scores_for(face, model):
        return {p: max(similarity(face.embeddings[model], r.embeddings[model]) for r in refs[p]) for p in people}

    rows = []           # per file
    every = []          # per usable face: (file, is the top face of its frame for person p per model, scores per model)
    for f in files:
        f_name = f
        path = os.path.join(event_dir, f)
        is_video = os.path.splitext(f)[1].lower() in VIDEO
        frames = video_frames(path, 2.0) if is_video else [(0.0, load(path))]
        best = {m: {p: None for p in people} for m in models}
        at = {m: {p: None for p in people} for m in models}       # second of the best frame (video)
        # Highest score of a face that is NOT the person: every face but the top one when they are in the file.
        other = {m: {p: None for p in people} for m in models}
        detected = usable = n_frames = 0
        shot, shot_score = None, -2.0
        for t, img in frames:
            if img is None:
                problems.append(f"event/{f}: could not be read")
                continue
            n_frames += 1
            found = pipe.faces(img, keep_all=True)
            detected += len(found)
            small = None
            scored = [f for f in found if f.embeddings]
            for m in models:
                for p in people:
                    ranked = sorted(max(similarity(f.embeddings[m], r.embeddings[m]) for r in refs[p]) for f in scored)
                    rest = ranked[:-1] if p in truth.get(f_name, set()) else ranked
                    if rest and (other[m][p] is None or rest[-1] > other[m][p]):
                        other[m][p] = rest[-1]
            for face in scored:
                every.append((f_name, {m: scores_for(face, m) for m in models}))
                usable += 1
                top = -1.0
                for m in models:
                    for p, s in scores_for(face, m).items():
                        if best[m][p] is None or s > best[m][p]:
                            best[m][p], at[m][p] = s, t
                        top = max(top, s) if m == models[0] else top
                if top > shot_score or shot is None:
                    small = pipe.resize(img)[0].copy() if small is None else small
                    shot, shot_score = (small, found), top
            if shot is None:
                shot = (pipe.resize(img)[0].copy(), found)
        thumb = ""
        if shot is not None:
            canvas, found = shot[0].copy(), shot[1]
            for face in found:
                x, y, w, h = [int(v) for v in face.box]
                label, colour = ("skipped", (150, 150, 150))
                if face.embeddings:
                    sc = scores_for(face, models[0])
                    p = max(sc, key=sc.get)
                    label, colour = f"{p} {sc[p]:.2f}", (0, 170, 0)
                cv2.rectangle(canvas, (x, y), (x + w, y + h), colour, max(2, canvas.shape[1] // 400))
                cv2.putText(canvas, label, (x, max(20, y - 8)), cv2.FONT_HERSHEY_SIMPLEX, max(0.6, canvas.shape[1] / 1200), colour, max(2, canvas.shape[1] // 500))
            thumb = jpeg_b64(canvas, 360)
        rows.append({"file": f, "kind": "video" if is_video else "photo", "frames": n_frames, "facesDetected": detected, "facesUsable": usable,
                     "truth": sorted(truth.get(f, set())), "scores": best, "otherFaces": other, "at": at, "thumb": thumb})

    # ---- per model: separable? gap? threshold?
    results = {}
    for m in models:
        pairs = [(r["file"], p, r["scores"][m][p], p in r["truth"]) for r in rows for p in people]
        # Other people standing next to the person are the most realistic non-matches: count them too.
        pairs += [(r["file"] + " · other faces", p, r["otherFaces"][m][p], False) for r in rows for p in people if p in r["truth"] and r["otherFaces"][m][p] is not None]
        res = analyse(pairs)
        same = [similarity(a.embeddings[m], b.embeddings[m]) for p in people for i, a in enumerate(refs[p]) for b in refs[p][i + 1:]]
        cross = [similarity(a.embeddings[m], b.embeddings[m]) for i, p in enumerate(people) for q in people[i + 1:] for a in refs[p] for b in refs[q]]
        res["refsLowestSamePerson"] = round(min(same), 3) if same else None
        res["refsHighestDifferentPeople"] = round(max(cross), 3) if cross else None
        results[m] = res

    safe = [m for m in models if results[m]["safeToShip"]]
    pick = max(safe, key=lambda m: results[m]["gap"]) if safe else None
    # ---- cascade: a fast first model filters, the safest model decides. Needs both models in the run.
    cascade = None
    if pick and len(models) > 1:
        first = next(m for m in models if m != pick)
        thr = results[pick]["threshold"]
        # Faces the deciding model accepts as the right person, and what the fast model scored them.
        accepted = [sc[first][p] for f, sc in every for p in people if p in truth.get(f, set()) and sc[pick][p] >= thr]
        others = [max(sc[first].values()) for f, sc in every if not any(p in truth.get(f, set()) and sc[pick][p] >= thr for p in people)]
        if accepted:
            # Highest 0.05 step that stays SAFE_GAP under the lowest of those scores.
            pre = round(np.floor((min(accepted) - SAFE_GAP) / 0.05 + 1e-9) * 0.05, 2)
            table = [{"prefilter": round(float(x), 2), "matchesKept": int(sum(a >= x for a in accepted)), "matches": len(accepted),
                      "othersToSlowModel": int(sum(o >= x for o in others)), "others": len(others)} for x in np.arange(0.10, 0.401, 0.05)]
            cascade = {"FACE_MODEL": f"{first}+{pick}", "FACE_THRESHOLD": thr, "FACE_PREFILTER": pre,
                       "lowestFirstModelScoreOfAMatch": round(min(accepted), 3), "table": table,
                       "othersToSlowModelAtPrefilter": int(sum(o >= pre for o in others)), "others": len(others)}
    summary = {"people": people, "eventFiles": len(files), "models": results, "FACE_MODEL": pick, "cascade": cascade,
               "FACE_THRESHOLD": results[pick]["threshold"] if pick else None, "problems": problems, "seconds": round(time.time() - started, 1),
               "gates": {"minFacePx": MIN_FACE, "minBlur": MIN_BLUR, "enrolMinFacePx": ENROL_MIN_FACE, "safeGap": SAFE_GAP}}
    with open(os.path.join(args.data, "report.json"), "w") as fh:
        json.dump({**summary, "files": [{k: v for k, v in r.items() if k != "thumb"} for r in rows]}, fh, indent=2, default=float)
    with open(os.path.join(args.data, "report.html"), "w") as fh:
        fh.write(render(summary, ref_rows, rows, models, people))

    for m in models:
        r = results[m]
        print(f"[{m}] separable={r['separable']} gap={r['gap']} minMatch={fmt(r['minMatch'])} maxNonMatch={fmt(r['maxNonMatch'])} "
              f"threshold={r['threshold']} ({r['thresholdFrom']}) safeToShip={r['safeToShip']} "
              f"falseMatches={len(r.get('falseMatchesAtThreshold', []))} missed={len(r.get('missedAtThreshold', [])) + len(r['missedNoUsableFace'])}")
    for p in problems:
        print("  ! " + p)
    if pick:
        print(f"FACE_MODEL={pick}\nFACE_THRESHOLD={results[pick]['threshold']}")
        if cascade:
            print(f"or as a cascade ({cascade['othersToSlowModelAtPrefilter']} of {cascade['others']} other faces reach the slow model, "
                  f"lowest {cascade['FACE_MODEL'].split('+')[0]} score of a match {cascade['lowestFirstModelScoreOfAMatch']}):\n"
                  f"FACE_MODEL={cascade['FACE_MODEL']}\nFACE_THRESHOLD={cascade['FACE_THRESHOLD']}\nFACE_PREFILTER={cascade['FACE_PREFILTER']}")
    else:
        print("No model is safe to ship on this set (needs separable and gap >= %.2f). Do not build on a threshold from this run." % SAFE_GAP)
    print("report: " + os.path.join(args.data, "report.html"))
    return 0 if pick else 1


def fmt(v) -> str:
    return "–" if v is None else f"{v:.3f}"


def render(summary: dict, ref_rows: list, rows: list, models: tuple, people: list) -> str:
    e = html.escape
    out = ["<!doctype html><meta charset=utf-8><title>Face harness report</title><style>"
           "body{font:14px/1.4 -apple-system,Segoe UI,sans-serif;margin:24px;color:#111}table{border-collapse:collapse;margin:12px 0}"
           "td,th{border:1px solid #ddd;padding:4px 8px;text-align:left;vertical-align:top}th{background:#f5f5f5}"
           ".ok{background:#dff5e1}.bad{background:#fbdcdc;font-weight:600}.miss{background:#fff1cc}.dim{color:#888}img{display:block;max-width:360px}"
           ".big{font-size:18px;font-weight:600}</style><h1>Face harness report</h1>"]
    if summary["FACE_MODEL"]:
        out.append(f"<p class=big>FACE_MODEL={e(summary['FACE_MODEL'])} &nbsp; FACE_THRESHOLD={summary['FACE_THRESHOLD']}</p>")
    else:
        out.append("<p class='big bad'>No model is safe to ship on this set. Do not build on a threshold from this run.</p>")
    c = summary.get("cascade")
    if c:
        out.append(f"<p class=big>Cascade: FACE_MODEL={e(c['FACE_MODEL'])} &nbsp; FACE_THRESHOLD={c['FACE_THRESHOLD']} &nbsp; FACE_PREFILTER={c['FACE_PREFILTER']}</p>"
                   f"<p>The first model filters every face, the second decides. Lowest first-model score of a true match: {c['lowestFirstModelScoreOfAMatch']}.</p>"
                   "<table><tr><th>Pre-filter<th>True matches kept<th>Other faces sent to the slow model</tr>"
                   + "".join(f"<tr><td>{t['prefilter']}<td>{t['matchesKept']} / {t['matches']}<td>{t['othersToSlowModel']} / {t['others']}</tr>" for t in c["table"]) + "</table>")
    out.append(f"<p>{len(people)} people, {summary['eventFiles']} event files, {summary['seconds']} s. Safe to ship = separable and gap ≥ {SAFE_GAP}.</p>")
    out.append("<table><tr><th>Model<th>Separable<th>Gap<th>Lowest match<th>Highest non-match<th>Threshold<th>False matches<th>Missed<th>Refs: same person ≥<th>Refs: different people ≤<th>Safe to ship</tr>")
    for m in models:
        r = summary["models"][m]
        missed = r.get("missedAtThreshold", []) + [x + " no usable face" for x in r["missedNoUsableFace"]]
        out.append(f"<tr><td>{e(m)}<td class={'ok' if r['separable'] else 'bad'}>{r['separable']}<td>{r['gap']}<td>{fmt(r['minMatch'])}<td>{fmt(r['maxNonMatch'])}"
                   f"<td>{r['threshold']} <span class=dim>{e(r['thresholdFrom'] or r.get('note', ''))}</span>"
                   f"<td class={'bad' if r.get('falseMatchesAtThreshold') else 'ok'}>{'<br>'.join(map(e, r.get('falseMatchesAtThreshold', []))) or '0'}"
                   f"<td class={'miss' if missed else 'ok'}>{'<br>'.join(map(e, missed)) or '0'}"
                   f"<td>{r['refsLowestSamePerson']}<td>{r['refsHighestDifferentPeople']}<td class={'ok' if r['safeToShip'] else 'bad'}>{r['safeToShip']}</tr>")
    out.append("</table>")
    if summary["problems"]:
        out.append("<h2>Problems</h2><ul>" + "".join(f"<li>{e(p)}" for p in summary["problems"]) + "</ul>")
    out.append("<h2>Reference selfies</h2><table><tr><th>Person<th>File<th><th>Face width px<th>Blur<th>Result</tr>")
    for r in ref_rows:
        out.append(f"<tr><td>{e(r['person'])}<td>{e(r['file'])}<td><img src='data:image/jpeg;base64,{r['thumb']}'><td>{r['faceWidth']}<td>{r['blur']}"
                   f"<td class={'ok' if r['ok'] else 'bad'}>{e(r['problem'] or 'ok')}</tr>")
    out.append("</table><h2>Event files: best score per person</h2><p>Green = should match and clears the threshold. Red = should not match but does. "
               "Yellow = should match but does not (or no usable face). Boxes on the thumbnail: nearest person and score (first model); grey = skipped as too small or blurred.</p>")
    out.append("<table><tr><th>File<th>Thumbnail<th>Truth<th>Faces (usable / found)" + "".join(f"<th>{e(m)} · {e(p)}" for m in models for p in people) + "</tr>")
    for r in rows:
        cells = []
        for m in models:
            t = summary["models"][m]["threshold"]
            for p in people:
                s, should = r["scores"][m][p], p in r["truth"]
                cls = ""
                if t is not None:
                    hit = s is not None and s >= t
                    cls = "ok" if should and hit else "bad" if hit else "miss" if should else ""
                when = f" <span class=dim>@{r['at'][m][p]:.1f}s</span>" if r["kind"] == "video" and s is not None else ""
                cells.append(f"<td class='{cls}'>{fmt(s)}{when}")
        out.append(f"<tr><td>{e(r['file'])}<br><span class=dim>{r['kind']}{', %d frames' % r['frames'] if r['kind'] == 'video' else ''}</span>"
                   f"<td>{'<img src=data:image/jpeg;base64,' + r['thumb'] + '>' if r['thumb'] else ''}<td>{e('; '.join(r['truth'])) or '<span class=dim>nobody</span>'}"
                   f"<td>{r['facesUsable']} / {r['facesDetected']}" + "".join(cells) + "</tr>")
    out.append("</table>")
    return "".join(out)


if __name__ == "__main__":
    sys.exit(main())
