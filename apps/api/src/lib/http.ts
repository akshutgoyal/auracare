import type { Response } from "express";
import type { PaginationMeta } from "@auracare/shared-types";

export function ok<T>(res: Response, data: T, status = 200, meta?: PaginationMeta) {
  return res.status(status).json({ success: true, data, ...(meta ? { meta } : {}) });
}

export function created<T>(res: Response, data: T) {
  return ok(res, data, 201);
}

export function noContent(res: Response) {
  return res.status(204).send();
}

export function paginationMeta(total: number, page: number, pageSize: number): PaginationMeta {
  return {
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export function paginated<T>(items: T[], total: number, page: number, pageSize: number) {
  return { items, meta: paginationMeta(total, page, pageSize) };
}

export function toIso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

export function toIsoRequired(value: Date): string {
  return value.toISOString();
}
