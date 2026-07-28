// GET/POST /api/birthday/wishes → thin alias that reuses the existing gated
// handlers (public feed excludes hidden/test; POST enforces the unlock rules).
import wishesGet from './wishes.js';
import wishPost from './wish-submit.js';

export default async function handler(req, res) {
  if (req.method === 'POST') return wishPost(req, res);
  return wishesGet(req, res);
}
