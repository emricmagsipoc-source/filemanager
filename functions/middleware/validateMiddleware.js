const ApiError = require('../utils/ApiError');

function validate(validatorFn) {
  return (req, _res, next) => {
    const errors = validatorFn(req.body);
    if (Array.isArray(errors) && errors.length > 0) {
      return next(new ApiError(400, errors[0].message || 'Validation failed.', errors));
    }
    return next();
  };
}

module.exports = { validate };
