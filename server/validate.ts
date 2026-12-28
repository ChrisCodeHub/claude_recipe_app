import type { Request, RequestHandler, Response } from 'express';
import type { z } from 'zod';

const PARTS = ['params', 'query', 'body'] as const;

type Schemas = Partial<Record<(typeof PARTS)[number], z.ZodType>>;

type Input<S extends Schemas> = {
  [Part in keyof S]: S[Part] extends z.ZodType ? z.output<S[Part]> : never;
};

type Issue = { in: (typeof PARTS)[number]; path: string; message: string };

/**
 * Validates parts of a request before running the handler, which receives the
 * parsed values. Responds with a 400 listing every problem if any are invalid.
 */
export function validated<S extends Schemas>(
  schemas: S,
  handler: (
    input: Input<S>,
    req: Request,
    res: Response,
  ) => void | Promise<void>,
): RequestHandler {
  return (req, res) => {
    const input: Partial<Record<keyof Schemas, unknown>> = {};
    const issues: Issue[] = [];

    for (const part of PARTS) {
      const result = schemas[part]?.safeParse(req[part]);
      if (!result) continue;

      if (result.success) {
        input[part] = result.data;
      } else {
        for (const { path, message } of result.error.issues) {
          issues.push({ in: part, path: path.map(String).join('.'), message });
        }
      }
    }

    if (issues.length > 0) {
      res.status(400).json({ error: 'Invalid request', issues });
      return;
    }

    // Returned so that Express catches errors from async handlers
    return handler(input as Input<S>, req, res);
  };
}
