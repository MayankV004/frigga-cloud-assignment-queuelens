/**
 * Wrap an async route handler and forward rejections to Express error middleware.
 * @param {Function} fn
 */
export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}
