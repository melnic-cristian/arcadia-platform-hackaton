import { config } from './config';
import { db } from './db';

// Transactional e-mail through Resend. Without RESEND_API_KEY nothing is sent and the invite link
// and QR code on the Scout "Signed" page are the only way in.

export function mailReady(): boolean {
  return Boolean(config().RESEND_API_KEY);
}

async function send(to: string, subject: string, text: string, html: string): Promise<boolean> {
  if (!mailReady()) return false;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${config().RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: config().MAIL_FROM, to: [to], subject, text, html }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.warn(`[mail] Resend answered ${res.status} for "${subject}"`);
    return res.ok;
  } catch (e) {
    console.warn(`[mail] could not reach Resend: ${(e as Error).name}`);
    return false;
  }
}

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Never throws: a failed e-mail must not undo a signing or a resend. Call after the transaction commits. */
export function sendArtistInvite(p: { to: string; artistName: string; invitedBy: string; url: string }): void {
  const subject = `${p.artistName}, your Arcadia Sound invite`;
  const text = [
    `Hi ${p.artistName},`,
    '',
    `${p.invitedBy} invited you to the Arcadia Sound Artist app. Your shows, your numbers, news about you and clips from your shows, in one place.`,
    '',
    `Create your account: ${p.url}`,
    '',
    'The link works for 30 days.',
  ].join('\n');
  const html = `<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;font-size:15px;line-height:1.5;color:#111">
<p>Hi ${esc(p.artistName)},</p>
<p>${esc(p.invitedBy)} invited you to the Arcadia Sound Artist app. Your shows, your numbers, news about you and clips from your shows, in one place.</p>
<p><a href="${esc(p.url)}" style="display:inline-block;padding:12px 20px;background:#111;color:#fff;border-radius:8px;text-decoration:none">Create your account</a></p>
<p style="color:#666;font-size:13px">The link works for 30 days. If the button does not open, copy this link: ${esc(p.url)}</p>
</div>`;
  void send(p.to, subject, text, html);
}

/** Looks the invite up again (after commit) and e-mails it. Never throws. */
export async function resendArtistInvite(inviteId: string): Promise<void> {
  if (!mailReady()) return;
  try {
    const r = await db.one<{ email: string; code: string; artist_name: string; invited_by: string }>(
      `select i.email, i.code, a.name as artist_name, coalesce(nullif(u.display_name, ''), u.first_name, 'Arcadia Sound') as invited_by
       from artist_invites i join artists a on a.id = i.artist_id left join users u on u.id = i.invited_by
       where i.id = $1 and i.accepted_at is null`, [inviteId]);
    if (r) sendArtistInvite({ to: r.email, artistName: r.artist_name, invitedBy: r.invited_by, url: artistInviteUrl(r.code) });
  } catch (e) {
    console.warn(`[mail] invite lookup failed: ${(e as Error).name}`);
  }
}

export const artistInviteUrl = (code: string): string => `${config().ARTIST_APP_URL.replace(/\/$/, '')}/invite/${code}`;
