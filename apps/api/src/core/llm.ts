import { createHash } from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import { config } from './config';

// The service computes the facts; the model only words them (AI.md). Every caller must
// be able to live with `null` and show its template text instead.

let client: Anthropic | null = null;
function getClient(): Anthropic | null {
  if (!config().ANTHROPIC_API_KEY) return null;
  if (!client) client = new Anthropic({ apiKey: config().ANTHROPIC_API_KEY, timeout: 30_000, maxRetries: 1 });
  return client;
}

const cache = new Map<string, unknown>();
const inflight = new Map<string, Promise<unknown | null>>();
const calls: number[] = [];
const fallbacks: number[] = [];

function mark(list: number[]): void {
  const now = Date.now();
  list.push(now);
  while (list.length && list[0] < now - 3_600_000) list.shift();
}

export function llmStatus() {
  const cutoff = Date.now() - 3_600_000;
  return {
    model: config().DISCO_MODEL,
    keyPresent: Boolean(config().ANTHROPIC_API_KEY),
    callsLastHour: calls.filter((t) => t >= cutoff).length,
    fallbacksLastHour: fallbacks.filter((t) => t >= cutoff).length,
  };
}

export interface JsonRequest<S extends z.ZodType> {
  system: string;
  /** Facts the model may use. Serialised deterministically; it is also the cache key. */
  input: unknown;
  schema: S;
  /** Return false to reject the output (unknown number, forbidden claim, …). */
  validate?: (value: z.infer<S>) => boolean;
  maxTokens?: number;
  /** How long the caller waits before using its fallback. The call still finishes and is cached. */
  waitMs?: number;
}

async function run<S extends z.ZodType>(req: JsonRequest<S>, key: string): Promise<z.infer<S> | null> {
  const api = getClient();
  if (!api) return null;
  const started = Date.now();
  mark(calls);
  try {
    const response = await api.messages.parse({
      model: config().DISCO_MODEL,
      max_tokens: req.maxTokens ?? 4000,
      system: req.system,
      messages: [{ role: 'user', content: JSON.stringify(req.input) }],
      output_config: { effort: 'low', format: zodOutputFormat(req.schema) },
    });
    // Never log the prompt or the input: model + latency only.
    console.log(`[llm] ${config().DISCO_MODEL} ${Date.now() - started} ms stop=${response.stop_reason}`);
    if (response.stop_reason === 'refusal' || response.stop_reason === 'max_tokens') return null;
    const value = response.parsed_output as z.infer<S> | null;
    if (value == null) return null;
    if (req.validate && !req.validate(value)) {
      console.log('[llm] output rejected by guard');
      return null;
    }
    cache.set(key, value);
    return value;
  } catch (e) {
    if (e instanceof Anthropic.APIError) console.log(`[llm] API error ${e.status ?? 'network'} after ${Date.now() - started} ms`);
    else console.log(`[llm] failed after ${Date.now() - started} ms`);
    return null;
  }
}

/**
 * Structured output from the model, or null (no key, slow, refusal, invalid, rejected by the guard).
 * Successes are cached by model + system + schema + input; failures are not.
 */
export async function llmJson<S extends z.ZodType>(req: JsonRequest<S>): Promise<z.infer<S> | null> {
  if (!config().ANTHROPIC_API_KEY) {
    mark(fallbacks);
    return null;
  }
  const key = createHash('sha256')
    .update(JSON.stringify([config().DISCO_MODEL, req.system, z.toJSONSchema(req.schema), req.input]))
    .digest('hex');
  if (cache.has(key)) return cache.get(key) as z.infer<S>;

  let pending = inflight.get(key) as Promise<z.infer<S> | null> | undefined;
  if (!pending) {
    pending = run(req, key).finally(() => inflight.delete(key));
    inflight.set(key, pending);
  }
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), req.waitMs ?? 6000).unref());
  const out = await Promise.race([pending, timeout]);
  if (out == null) mark(fallbacks);
  return out;
}
