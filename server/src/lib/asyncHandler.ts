import type { NextFunction, Request, RequestHandler, Response } from "express";

/** Express 5 types `req.params` as `string | string[]`; this app uses named `:param` segments only. */
export type StringParams = Record<string, string>;

export function asyncHandler(
  handler: (req: Request<StringParams>, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    handler(req as Request<StringParams>, res, next).catch(next);
  };
}
