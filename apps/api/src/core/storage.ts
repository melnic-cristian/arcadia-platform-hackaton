import { DeleteObjectsCommand, GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config } from './config';

// Object storage (the Railway bucket). Private: everything is read through signed URLs that last 15 minutes.
const TTL = 15 * 60;
let client: S3Client | null = null;

export function storageReady(): boolean {
  const c = config();
  return Boolean(c.S3_ENDPOINT && c.S3_BUCKET && c.S3_ACCESS_KEY_ID && c.S3_SECRET_ACCESS_KEY);
}
function s3(): S3Client {
  if (!storageReady()) throw new Error('Storage is not set up');
  const c = config();
  client ??= new S3Client({
    region: c.S3_REGION, endpoint: c.S3_ENDPOINT, forcePathStyle: c.S3_ADDRESSING === 'path', credentials: { accessKeyId: c.S3_ACCESS_KEY_ID!, secretAccessKey: c.S3_SECRET_ACCESS_KEY! },
    // Presigned PUTs must not carry a checksum the browser cannot compute.
    requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED',
  });
  return client;
}
const bucket = () => config().S3_BUCKET!;

export async function signedGet(key: string | null | undefined): Promise<string | null> {
  if (!key || !storageReady()) return null;
  return getSignedUrl(s3(), new GetObjectCommand({ Bucket: bucket(), Key: key }), { expiresIn: TTL });
}
export async function signedPut(key: string, contentType: string): Promise<{ uploadUrl: string; headers: Record<string, string> }> {
  const uploadUrl = await getSignedUrl(s3(), new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType }), { expiresIn: TTL });
  return { uploadUrl, headers: { 'Content-Type': contentType } };
}
export async function putObject(key: string, body: Buffer, contentType: string): Promise<void> {
  await s3().send(new PutObjectCommand({ Bucket: bucket(), Key: key, Body: body, ContentType: contentType }));
}
export async function objectExists(key: string): Promise<boolean> {
  const out = await s3().send(new ListObjectsV2Command({ Bucket: bucket(), Prefix: key, MaxKeys: 1 }));
  return (out.Contents ?? []).some((o) => o.Key === key);
}
export async function deleteObjects(keys: (string | null | undefined)[]): Promise<void> {
  const list = keys.filter((k): k is string => Boolean(k));
  if (!list.length || !storageReady()) return;
  for (let i = 0; i < list.length; i += 500) {
    await s3().send(new DeleteObjectsCommand({ Bucket: bucket(), Delete: { Objects: list.slice(i, i + 500).map((Key) => ({ Key })), Quiet: true } }));
  }
}
/** Deletes everything under a prefix. The prefix must end with "/" so a user id can never match another's. */
export async function deletePrefix(prefix: string): Promise<void> {
  if (!storageReady() || !prefix.endsWith('/') || prefix.length < 8) return;
  let token: string | undefined;
  do {
    const out = await s3().send(new ListObjectsV2Command({ Bucket: bucket(), Prefix: prefix, ContinuationToken: token }));
    await deleteObjects((out.Contents ?? []).map((o) => o.Key));
    token = out.IsTruncated ? out.NextContinuationToken : undefined;
  } while (token);
}

/** A data URL or bare base64 → bytes, for JPEG or PNG only. */
export function decodeImage(imageBase64: string, maxBytes: number): { bytes: Buffer; contentType: string; ext: string } | null {
  const raw = imageBase64.replace(/^data:image\/[a-z+]+;base64,/i, '');
  if (!/^[A-Za-z0-9+/=\s]+$/.test(raw)) return null;
  const bytes = Buffer.from(raw, 'base64');
  if (bytes.length < 1000 || bytes.length > maxBytes) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return { bytes, contentType: 'image/jpeg', ext: 'jpg' };
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return { bytes, contentType: 'image/png', ext: 'png' };
  return null;
}
