import type { NextFunction, Request, Response } from "express";
import { body, validationResult } from "express-validator";

const safeRequestBody = body().custom((value: unknown) => {
  const inspect = (item: unknown): boolean => {
    if (typeof item === "string") {
      return (
        !item.includes("\0") &&
        !/<\s*\/?\s*(script|iframe|object|embed|svg|math)\b/i.test(item) &&
        !/\bon[a-z]+\s*=/i.test(item) &&
        !/javascript\s*:/i.test(item) &&
        !/data\s*:\s*text\/html/i.test(item)
      );
    }
    if (Array.isArray(item)) return item.every(inspect);
    if (typeof item === "object" && item !== null) {
      return Object.values(item).every(inspect);
    }
    return true;
  };
  if (!inspect(value)) {
    throw new Error("Request contains unsupported markup or control characters.");
  }
  return true;
});

export function validateInput(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  void safeRequestBody.run(req).then(() => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({
        message: "Request contains invalid input.",
        errors: errors.array().map(({ msg }) => ({ message: msg })),
      });
      return;
    }
    next();
  }).catch(next);
}
