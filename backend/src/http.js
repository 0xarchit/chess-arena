import { z, ZodError } from 'zod';

export class ArenaError extends Error {
  constructor(status, code, message) {
    super(message);
    Object.assign(this, { status, code });
  }
}

export const objectId = z.string().regex(/^[a-f\d]{24}$/i).transform(id => id.toLowerCase());
export const category = z.enum(['bullet', 'blitz', 'rapid']);
export const timeControl = z.enum(['1+0', '3+2', '5+0', '10+0']);
export const colour = z.enum(['w', 'b', 'random']);
export const moveInput = z.object({
  uci: z.string().regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/),
  promotion: z.enum(['q', 'r', 'b', 'n']).optional(),
  moveNo: z.number().int().min(1),
  positionRevision: z.number().int().min(0).optional(),
});
export const pageInput = z.object({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(80).optional(),
  sort: z.enum(['createdAt', '-createdAt']).default('-createdAt'),
});

export const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });
export const notFound = (message = 'Resource not found') => new ArenaError(404, 'NOT_FOUND', message);
export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
export function errorPayload(error) {
  if (error instanceof ArenaError) return { code: error.code, message: error.message };
  if (error instanceof ZodError) {
    return {
      code: 'VALIDATION_ERROR',
      message: 'Correct the invalid fields and try again.',
      details: error.issues.map(({ path, message }) => ({ path, message })),
    };
  }
  if (error?.code === 11000) return { code: 'CONFLICT', message: 'This record already exists.' };
  if (error?.status === 400) return { code: 'INVALID_REQUEST', message: 'Invalid request body.' };
  if (error?.status === 413) return { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large.' };
  console.error(error);
  return { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' };
}
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const payload = errorPayload(error);
  const status = error instanceof ArenaError ? error.status : ({
    VALIDATION_ERROR: 400, INVALID_REQUEST: 400, CONFLICT: 409, PAYLOAD_TOO_LARGE: 413,
  }[payload.code] ?? 500);
  res.status(status).json({ success: false, error: payload });
}
export async function paginate(model, filter, options, sort = { createdAt: -1, _id: -1 }, select) {
  const { page, limit } = options;
  const query = model.find(filter).sort(sort).skip((page - 1) * limit).limit(limit);
  if (select) query.select(select);
  const [items, total] = await Promise.all([query.lean(), model.countDocuments(filter)]);
  return { items, page, limit, total, totalPages: Math.ceil(total / limit) };
}
