import type { Response } from "express";

export type ErrorParams = Record<string, string | number>;

export function sendData<T>(res: Response, status: number, data: T) {
  return res.status(status).json({ data });
}

export function sendPaginated<T>(res: Response, status: number, items: T[], nextCursor: string | null) {
  return res.status(status).json({ data: { items, nextCursor } });
}

export function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
  params?: ErrorParams,
) {
  return res.status(status).json({
    error: params && Object.keys(params).length > 0 ? { code, message, params } : { code, message },
  });
}
