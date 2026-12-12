/**
 * Validates req.body against a Zod schema and responds with structured field errors on failure.
 */
export function validateRequest(zodSchema) {
  return (req, res, next) => {
    const validationResult = zodSchema.safeParse(req.body);

    if (!validationResult.success) {
      const details = validationResult.error.issues.map((issue) => ({
        field: issue.path.length > 0 ? issue.path.join('.') : 'body',
        message: issue.message,
      }));

      return res.status(400).json({
        error: 'Validation failed',
        details,
      });
    }

    req.body = validationResult.data;
    return next();
  };
}
