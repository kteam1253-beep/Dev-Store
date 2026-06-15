import { HttpError } from "../utils/http.js";
import { cleanObject } from "../utils/sanitize.js";

export const validateBody = (schema) => (req, _res, next) => {
  const result = schema.safeParse(cleanObject(req.body));
  if (!result.success) {
    return next(new HttpError(422, "Validation failed", result.error.flatten()));
  }
  req.body = result.data;
  next();
};

export const validateQuery = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.query);
  if (!result.success) return next(new HttpError(422, "Validation failed", result.error.flatten()));
  req.query = result.data;
  next();
};
