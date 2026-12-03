import type { NextFunction, Request, Response } from "express";
import { ZodError, type ZodSchema, type ZodTypeAny, type z } from "zod";
import { badRequest } from "../lib/errors.js";

type Part = "body" | "query" | "params";

export function validate(schema: ZodSchema, part: Part = "body") {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[part]);
    if (!result.success) {
      return next(badRequest("Please check the highlighted fields", formatZodError(result.error)));
    }
    // Express 4 allows reassigning parsed values back onto the request
    if (part === "body") req.body = result.data;
    else if (part === "query") Object.assign(req.query, result.data);
    else Object.assign(req.params, result.data);
    return next();
  };
}

export function formatZodError(error: ZodError) {
  return error.issues.map((issue) => ({
    field: issue.path.join(".") || "form",
    message: issue.message,
  }));
}

/** Parse a value against a schema, returning the fully inferred output type. */
export function validateQuery<S extends ZodTypeAny>(schema: S, value: unknown): z.infer<S> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw badRequest("Invalid query parameters", formatZodError(result.error));
  }
  return result.data;
}
