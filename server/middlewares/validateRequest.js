const { AppError } = require("../utils/errorHandler");

const validateRequest = (schema) => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const messages = error.details.map((detail) => detail.message);
      return next(new AppError(`Validation error: ${messages.join(", ")}`, 400));
    }

    // Replace body with the stripped/validated payload
    req.body = value;
    next();
  };
};

const validateQuery = (schema) => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.query, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const messages = error.details.map((detail) => detail.message);
      return next(new AppError(`Query validation error: ${messages.join(", ")}`, 400));
    }

    req.query = value;
    next();
  };
};

module.exports = {
  validateRequest,
  validateQuery,
};
