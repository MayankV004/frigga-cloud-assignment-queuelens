/**
 * Validate request body, query, and/or params against Zod schemas.
 * Stores parsed results on req.validated (Express 5 req.query is read-only).
 * @param {{ body?: import('zod').ZodType, query?: import('zod').ZodType, params?: import('zod').ZodType }} schemas
 */
export function validate(schemas) {
  return (req, _res, next) => {
    const validated = {};
    if (schemas.params) {
      validated.params = schemas.params.parse(req.params);
    }
    if (schemas.query) {
      validated.query = schemas.query.parse(req.query);
    }
    if (schemas.body) {
      validated.body = schemas.body.parse(req.body);
    }
    req.validated = validated;
    next();
  };
}
