import { z } from 'zod';

// Footage finder (API §2). A fan sees only their own matches; Management sees counts only; the artist sees clips.

export const ConsentBody = z.strictObject({ optIn: z.boolean() });
export type ConsentBody = z.infer<typeof ConsentBody>;
export const FaceBody = z.strictObject({ imageBase64: z.string().min(100) });
export type FaceBody = z.infer<typeof FaceBody>;
export const SeenBody = z.strictObject({ showId: z.guid() });
export type SeenBody = z.infer<typeof SeenBody>;
export const FaceResult = z.object({ enrolled: z.boolean(), problem: z.string().nullable(), references: z.number() });
export type FaceResult = z.infer<typeof FaceResult>;

export const FootageItem = z.object({
  mediaId: z.guid(), kind: z.enum(['photo', 'video']), title: z.string().nullable(), tStart: z.number(), tEnd: z.number(),
  thumbUrl: z.string().nullable(), url: z.string().nullable(), aiMatched: z.literal(true), matchedAt: z.string(), seen: z.boolean(),
});
export type FootageItem = z.infer<typeof FootageItem>;
export const FanFootage = z.object({
  optIn: z.boolean(), enrolled: z.boolean(), available: z.boolean(),
  /** The fan's newest accepted selfie (the reference photo), signed for a short time; null when there is none. */
  facePhotoUrl: z.string().nullable(),
  shows: z.array(z.object({ showId: z.guid(), label: z.string(), date: z.string(), items: z.array(FootageItem), newCount: z.number() })),
});
export type FanFootage = z.infer<typeof FanFootage>;

export const UploadUrlBody = z.strictObject({
  showId: z.guid(), kind: z.enum(['photo', 'video']), filename: z.string().min(1).max(200),
  contentType: z.string().regex(/^(image\/(jpeg|png)|video\/(mp4|quicktime))$/, 'Use a JPEG or PNG photo, or an MP4 or MOV video'),
});
export type UploadUrlBody = z.infer<typeof UploadUrlBody>;
export const UploadUrl = z.object({ mediaId: z.guid(), uploadUrl: z.string(), headers: z.record(z.string(), z.string()) });
export type UploadUrl = z.infer<typeof UploadUrl>;
export const CompleteBody = z.strictObject({ title: z.string().trim().max(120).optional() });
export type CompleteBody = z.infer<typeof CompleteBody>;
export const MediaAdminRow = z.object({
  mediaId: z.guid(), title: z.string().nullable(), kind: z.enum(['photo', 'video']), durationS: z.number().nullable(),
  scanStatus: z.enum(['none', 'queued', 'scanning', 'done', 'failed']),
  /** A count. Management never sees who. */
  matchedFans: z.number(), aiPick: z.boolean(), readyToPost: z.boolean(),
});
export type MediaAdminRow = z.infer<typeof MediaAdminRow>;

export const Clip = z.object({
  mediaId: z.guid(), kind: z.enum(['photo', 'video']), title: z.string(), durationLabel: z.string().nullable(), aspect: z.string().nullable(), resolution: z.string().nullable(),
  camera: z.string().nullable(), aiPick: z.boolean(), readyToPost: z.boolean(), posterUrl: z.string().nullable(), url: z.string().nullable(),
});
export type Clip = z.infer<typeof Clip>;
export const ArtistFootage = z.object({ shows: z.array(z.object({ showId: z.guid(), label: z.string(), date: z.string(), clips: z.number(), isNew: z.boolean() })) });
export type ArtistFootage = z.infer<typeof ArtistFootage>;
export const ArtistFootageShow = z.object({ showId: z.guid(), label: z.string(), aiPicked: z.number(), clips: z.array(Clip), privacyNote: z.string() });
export type ArtistFootageShow = z.infer<typeof ArtistFootageShow>;
