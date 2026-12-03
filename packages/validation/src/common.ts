import { z } from "zod";

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const uuidParamSchema = z.object({ id: z.string().uuid() });

export const idParamSchema = z.object({ id: z.string().min(1) });

export type Pagination = z.infer<typeof paginationSchema>;
