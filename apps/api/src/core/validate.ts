import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';

/** Validates a body or query with a zod schema; unknown fields are rejected by strict schemas. */
export function parse<S extends z.ZodType>(schema: S, data: unknown): z.infer<S> {
  const r = schema.safeParse(data ?? {});
  if (r.success) return r.data;
  const first = r.error.issues[0];
  const where = first.path.length ? `${first.path.join('.')}: ` : '';
  throw new BadRequestException(`${where}${first.message}`);
}

export const Uuid = z.string().uuid();
export function parseId(id: unknown): string {
  return parse(Uuid, id);
}
