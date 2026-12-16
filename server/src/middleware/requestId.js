import crypto from 'node:crypto';

const VALID_REQUEST_ID = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * Attach a validated or freshly generated correlation ID to each request.
 */
export function requestId(req, res, next) {
  const incoming = req.get('x-request-id');
  const id = incoming && VALID_REQUEST_ID.test(incoming)
    ? incoming
    : `req_${crypto.randomUUID()}`;

  req.id = id;
  res.setHeader('x-request-id', id);
  next();
}
