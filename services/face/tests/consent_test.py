"""Consent and privacy checks against a LOCAL API + face-service + database + bucket. No real faces are used:
rows that need an embedding get random numbers, and photos are noise.

    cd services/face && .venv/bin/python tests/consent_test.py

Reads apps/api/.env and services/face/.env for local addresses and test accounts. Refuses to run against anything
that is not on this machine. Prints one line per check; never prints a secret.
"""
import base64
import json
import os
import sys
import urllib.error
import urllib.request
import uuid

import boto3
import cv2
import numpy as np
import psycopg
from botocore.config import Config

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))


def env_file(path: str) -> dict:
    out = {}
    for line in open(path):
        if "=" in line and not line.startswith("#"):
            k, v = line.rstrip("\n").split("=", 1)
            out[k] = v
    return out


API_ENV = env_file(os.path.join(ROOT, "apps", "api", ".env"))
FACE_ENV = env_file(os.path.join(ROOT, "services", "face", ".env"))
API = f"http://127.0.0.1:{API_ENV.get('PORT', '3001')}/api"
FACE = API_ENV["FACE_SERVICE_URL"].rstrip("/")
for name, url in (("DATABASE_URL", API_ENV["DATABASE_URL"]), ("S3_ENDPOINT", API_ENV["S3_ENDPOINT"]), ("FACE_SERVICE_URL", FACE)):
    if "localhost" not in url and "127.0.0.1" not in url:
        sys.exit(f"{name} is not local. These tests only run against this machine.")

passed = failed = 0


def check(name: str, ok: bool, detail: str = "") -> None:
    global passed, failed
    passed, failed = passed + bool(ok), failed + (not ok)
    print(("PASS  " if ok else "FAIL  ") + name + (f"  [{detail}]" if detail and not ok else ""))


def call(method: str, url: str, body=None, token: str | None = None, headers: dict | None = None):
    h = {**({} if body is None else {"content-type": "application/json"}), **(headers or {})}
    if token:
        h["authorization"] = "Bearer " + token
    req = urllib.request.Request(url, method=method, headers=h, data=None if body is None else json.dumps(body).encode())
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            return e.code, json.loads(raw)
        except ValueError:
            return e.code, None


def login(email: str, password_var: str, app: str) -> tuple:
    code, out = call("POST", API + "/auth/login", {"email": email, "password": API_ENV[password_var], "app": app})
    if code not in (200, 201):
        sys.exit(f"login failed for the {app} test account ({code})")
    return out["token"], out["user"]["id"]


def noise_jpeg(w=900, h=1200) -> bytes:
    return cv2.imencode(".jpg", (np.random.rand(h, w, 3) * 255).astype(np.uint8))[1].tobytes()


s3 = boto3.client("s3", endpoint_url=API_ENV["S3_ENDPOINT"], region_name=API_ENV["S3_REGION"], aws_access_key_id=API_ENV["S3_ACCESS_KEY_ID"],
                  aws_secret_access_key=API_ENV["S3_SECRET_ACCESS_KEY"], config=Config(s3={"addressing_style": "path"}))
BUCKET = API_ENV["S3_BUCKET"]
objects = lambda prefix: [o["Key"] for o in s3.list_objects_v2(Bucket=BUCKET, Prefix=prefix).get("Contents", [])]  # noqa: E731
KEY = {"x-internal-key": FACE_ENV["FACE_INTERNAL_KEY"]}

team = [e.strip() for e in API_ENV["TEAM_FAN_EMAILS"].split(",") if e.strip()]
fan_a, id_a = login(team[0], "FAN_DEMO_PASSWORD", "fan")
fan_b, id_b = login(team[1], "FAN_DEMO_PASSWORD", "fan")
manager, _ = login(API_ENV["MANAGER_EMAIL"], "MANAGER_PASSWORD", "management")
artist, _ = login(API_ENV["ARTIST_DEMO_EMAIL"], "ARTIST_DEMO_PASSWORD", "artist")
db = psycopg.connect(API_ENV["DATABASE_URL"], autocommit=True)
one = lambda sql, *a: db.execute(sql, a).fetchone()[0]  # noqa: E731
showcase = one("select id::text from past_shows where venue = 'Arcadia showcase'")
other_show = one("select p.id::text from past_shows p where p.venue <> 'Arcadia showcase' and not exists (select 1 from past_attendance pa where pa.show_id = p.id and pa.user_id = %s) limit 1", id_a)

# clean slate for every team test fan (opting out erases what is held for them)
for tok in [fan_a, fan_b] + [login(e, "FAN_DEMO_PASSWORD", "fan")[0] for e in team[2:]]:
    call("PATCH", API + "/fan/footage/consent", {"optIn": False}, tok)

# ---- face-service is closed without the key
check("face-service: no key → 401", call("POST", FACE + "/scan-user", {"user_id": id_a, "show_ids": [showcase]})[0] == 401)
check("face-service: wrong key → 401", call("POST", FACE + "/enroll", {"user_id": id_a, "keys": []}, headers={"x-internal-key": "nope"})[0] == 401)

# ---- no opt-in, no face
code, out = call("GET", API + "/fan/footage", token=fan_a)
check("fan, not opted in: footage is empty", code == 200 and out["optIn"] is False and out["enrolled"] is False and out["shows"] == [])
selfie = base64.b64encode(noise_jpeg()).decode()
check("fan, not opted in: selfie refused (400)", call("POST", API + "/fan/footage/face", {"imageBase64": selfie}, fan_a)[0] == 400)
check("fan, not opted in: nothing stored", not objects(f"faces/{id_a}/") and one("select count(*) from face_references where user_id = %s", id_a) == 0)
check("face-service: enrol refused for a fan who has not opted in (403)", call("POST", FACE + "/enroll", {"user_id": id_a, "keys": [f"faces/{id_a}/x.jpg"]}, headers=KEY)[0] == 403)

# ---- opt in; a photo without a face is rejected and not kept
code, out = call("PATCH", API + "/fan/footage/consent", {"optIn": True}, fan_a)
check("fan opts in", code == 200 and out == {"optIn": True})
code, out = call("POST", API + "/fan/footage/face", {"imageBase64": selfie}, fan_a)
check("photo without a face: not enrolled, and the reason comes from the face check itself",
      code == 200 and out["enrolled"] is False and "No face found" in (out["problem"] or ""), f"{code} {out.get('problem') if out else ''}")
check("rejected photo is not kept", not objects(f"faces/{id_a}/") and one("select count(*) from face_references where user_id = %s", id_a) == 0)
code, out = call("POST", FACE + "/enroll", {"user_id": id_a, "keys": [f"faces/{id_b}/x.jpg"]}, headers=KEY)
check("face-service: a key from another fan's folder is refused", code == 200 and out["results"][0]["ok"] is False and out["references"] == 0)

# ---- roles
check("manager cannot use fan footage routes (403)", call("GET", API + "/fan/footage", token=manager)[0] == 403)
check("fan cannot list show media (403)", call("GET", API + f"/management/shows/{showcase}/media", token=fan_a)[0] == 403)
check("fan cannot open artist footage (403)", call("GET", API + "/artist/footage", token=fan_a)[0] == 403)
check("no token → 401", call("GET", API + "/fan/footage")[0] == 401)

# ---- upload a (noise) photo to the showcase show as the manager
code, up = call("POST", API + "/management/media/upload-url", {"showId": showcase, "kind": "photo", "filename": "consent-test.jpg", "contentType": "image/jpeg"}, manager)
check("manager gets an upload URL", code == 200 and "uploadUrl" in up, str(code))
media_id = up["mediaId"]
put = urllib.request.Request(up["uploadUrl"], method="PUT", data=noise_jpeg(), headers=up["headers"])
check("presigned PUT works", urllib.request.urlopen(put, timeout=30).status == 200)
code, row = call("POST", API + f"/management/media/{media_id}/complete", {}, manager)
check("complete → media row; no scan queued when nobody is enrolled", code == 200 and row["scanStatus"] == "none" and row["matchedFans"] == 0, json.dumps(row))

# ---- synthetic matches (random numbers, not faces) to test visibility and deletion
DIMS = {"sface": 128, "auraface": 512}
MODELS = [m for m in FACE_ENV.get("FACE_MODEL", "sface").split("+") if m]


def random_vec(model: str) -> list:
    v = np.random.rand(DIMS[model]).astype(np.float32)
    return (v / np.linalg.norm(v)).tolist()


call("PATCH", API + "/fan/footage/consent", {"optIn": True}, fan_b)
for uid in (id_a, id_b):
    selfie = f"faces/{uid}/{uuid.uuid4()}.jpg"
    for m in MODELS:   # one row per model for the same selfie, as the service writes them
        db.execute("insert into face_references (user_id, model, embedding, source_key) values (%s, %s, %s, %s)", (uid, m, random_vec(m), selfie))
    for key in (f"faces/{uid}/{uuid.uuid4()}.jpg", f"clips/{uid}/{media_id}-thumb.jpg"):
        s3.put_object(Bucket=BUCKET, Key=key, Body=b"test")
    db.execute("insert into footage_matches (media_id, user_id, score, thumb_key, notified_at) values (%s, %s, 0.9, %s, now())", (media_id, uid, f"clips/{uid}/{media_id}-thumb.jpg"))

code, out = call("GET", API + "/fan/footage", token=fan_a)
items = [i for s in out["shows"] for i in s["items"]]
check("fan A sees their own moment", code == 200 and len(items) == 1 and items[0]["mediaId"] == media_id and items[0]["aiMatched"] is True)
check("fan A's response carries no other fan", id_b not in json.dumps(out))
code, rows = call("GET", API + f"/management/shows/{showcase}/media", token=manager)
mine = next(r for r in rows if r["mediaId"] == media_id)
dump = json.dumps(rows)
check("management sees a count only", mine["matchedFans"] == 2 and id_a not in dump and id_b not in dump and "clips/" not in dump and team[0] not in dump)
code, out = call("GET", API + f"/artist/footage/{showcase}", token=artist)
dump = json.dumps(out)
check("artist sees clips and the privacy note, no fan data", code == 200 and any(c["mediaId"] == media_id for c in out["clips"]) and "opted in" in out["privacyNote"] and id_a not in dump and "clips/" not in dump)

# ---- the service only compares against opted-in fans with a ticket or attendance for that show
sys.path.insert(0, os.path.join(ROOT, "services", "face"))
os.environ.update({k: v for k, v in FACE_ENV.items()})
import app as face_app  # noqa: E402

check("eligible for the showcase: exactly the opted-in, enrolled attendees", set(face_app.references(db, showcase)) == {id_a, id_b})
check("not eligible for a show they did not attend", id_a not in face_app.references(db, other_show))
db.execute("update users set footage_opt_in = false where id = %s", (id_b,))
check("not eligible once opt-in is off", set(face_app.references(db, showcase)) == {id_a})
db.execute("update users set footage_opt_in = true where id = %s", (id_b,))
if len(MODELS) > 1:
    db.execute("delete from face_references where user_id = %s and model = %s", (id_b, MODELS[-1]))
    check("a fan without a reference for the deciding model is not compared", set(face_app.references(db, showcase)) == {id_a})
    db.execute("insert into face_references (user_id, model, embedding) values (%s, %s, %s)", (id_b, MODELS[-1], random_vec(MODELS[-1])))
if FACE_ENV.get("FACE_THRESHOLD") in (None, ""):
    check("no threshold set → scanning answers 503 (nothing runs on a guessed value)", call("POST", FACE + "/scan-user", {"user_id": id_a, "show_ids": [showcase]}, headers=KEY)[0] == 503)

# ---- "Not you?" and other people's moments
check("fan A cannot hide a moment that is not theirs (404)", call("POST", API + f"/fan/footage/{uuid.uuid4()}/hide", token=fan_a)[0] == 404)

# ---- delete my face data
code, out = call("DELETE", API + "/fan/footage/face", token=fan_a)
check("delete my face data → ok", code == 200 and out == {"ok": True})
check("after delete: no references, no matches", one("select count(*) from face_references where user_id = %s", id_a) == 0 and one("select count(*) from footage_matches where user_id = %s", id_a) == 0)
check("after delete: no selfie or clip objects", not objects(f"faces/{id_a}/") and not objects(f"clips/{id_a}/"))
check("after delete: fan B is untouched", one("select count(*) from footage_matches where user_id = %s", id_b) == 1 and len(objects(f"clips/{id_b}/")) == 1)
code, out = call("GET", API + "/fan/footage", token=fan_a)
check("after delete: no moments listed", out["enrolled"] is False and out["shows"] == [])

# ---- opting out deletes too
code, out = call("PATCH", API + "/fan/footage/consent", {"optIn": False}, fan_b)
check("opt out deletes fan B's references, matches and objects", one("select count(*) from face_references where user_id = %s", id_b) == 0
      and one("select count(*) from footage_matches where user_id = %s", id_b) == 0 and not objects(f"faces/{id_b}/") and not objects(f"clips/{id_b}/"))

# ---- tidy up
call("PATCH", API + "/fan/footage/consent", {"optIn": False}, fan_a)
key = one("select storage_key from event_media where id = %s", media_id)
db.execute("delete from event_media where id = %s", (media_id,))
s3.delete_object(Bucket=BUCKET, Key=key)
print(f"\n{passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
