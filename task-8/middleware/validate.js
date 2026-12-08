// Small validation-middleware factory: rejects a bad body before it reaches the handler.
//
//   validate({ n: (v) => Number.isInteger(v) && v > 0 || 'n must be a positive integer' })

module.exports = function validate(schema) {
  return (req, res, next) => {
    const errors = {};
    for (const [field, check] of Object.entries(schema)) {
      const result = check(req.body?.[field], req.body);
      if (result !== true) errors[field] = typeof result === 'string' ? result : `Invalid ${field}`;
    }
    if (Object.keys(errors).length) return res.status(422).json({ error: 'Validation failed', errors, requestId: req.id });
    next();
  };
};
