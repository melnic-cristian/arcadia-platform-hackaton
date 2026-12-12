import { z } from 'zod';
import { llmJson } from '../core/llm';
import { common } from '../contracts';
import { allOk, textOk } from '../platform/ai-guard';

// Prompts are server-side only (AI.md §2). The service computes the facts; the model words them.

const INSIGHTS = `You are Disco, the assistant inside Arcadia Sound's label management app. You receive facts computed from the label's data. Rewrite them as short, plain bullets: one bullet per fact, same order, each under 25 words. Keep every number exactly as written and add no new numbers or facts. When two channels or events move together, say it is a correlation, not proof. Never say where fans or ticket buyers live: city data is streaming data only. No hype words.`;

export const DISCO = `You are Disco, the assistant inside Arcadia Sound's label management app. You write short, plain, factual text for a label manager. You receive JSON with the alert, the relevant metrics, the action templates (type, audience rules, offer, message template with variables) and audience counts. Fill the template variables. Write fan-facing copy in a warm, direct tone, no hype words, no emojis unless the template has them. Only use numbers that appear in the input, written the same way. Never claim causation between platforms: when two channels move together it is correlation, not proof. Never mention data you were not given. Never suggest actions outside the templates. Ticket buyer location is unknown: city data is streaming data only. Audiences are defined by follows, past purchases and loyalty tier, never by where fans live: write "for the Timișoara show", never "fans in Timișoara".`;

/** Facts → bullets. With no key, a slow model or a rejected output, the facts are shown as written. */
export async function phraseFacts(facts: string[], opts: { system?: string; maxWords?: number } = {}): Promise<common.AiBullets> {
  const clean = facts.filter(Boolean);
  const fallback: common.AiBullets = { bullets: clean, ai: false, label: 'From your data' };
  if (!clean.length) return fallback;
  const out = await llmJson({
    system: opts.system ?? INSIGHTS,
    input: { facts: clean },
    schema: z.object({ bullets: z.array(z.string()) }),
    // a fact that says "correlation" must still say it after rewording
    validate: (v) =>
      v.bullets.length === clean.length && allOk(v.bullets, clean, { maxWords: opts.maxWords ?? 28 }) &&
      clean.every((f, i) => !/correlation/i.test(f) || /correlation/i.test(v.bullets[i])),
    maxTokens: 1500,
  });
  return out ? { bullets: out.bullets, ai: true, label: 'AI read' } : fallback;
}

/** Campaign copy from a template. Returns null when the model is unavailable or its text is rejected. */
export async function discoCopy(input: {
  alert: unknown; template: { name: string; type: string; message: { title: string; body: string }; offer: unknown };
  variables: Record<string, string | undefined>; draft: { title: string; body: string }; instruction?: string;
}): Promise<{ title: string; body: string } | null> {
  const out = await llmJson({
    system: `${DISCO}\n\nWrite one Fan app message from the template. Keep the literal text {tier} if the template uses it: it is filled per fan when the message is sent. The title is under 70 characters and the body under 280. Return message_title and message_body.`,
    input,
    schema: z.object({ message_title: z.string(), message_body: z.string() }),
    validate: (v) =>
      textOk(v.message_title, input, { maxChars: 90 }) && textOk(v.message_body, input, { maxChars: 320 }) &&
      !/\{(?!tier\})\w+\}/.test(v.message_title + v.message_body),
    maxTokens: 1200,
    waitMs: 8000,
  });
  return out ? { title: out.message_title.trim(), body: out.message_body.trim() } : null;
}
