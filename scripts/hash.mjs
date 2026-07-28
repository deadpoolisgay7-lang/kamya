/* Generate a scrypt hash for a code/password. Usage:
     node scripts/hash.mjs "your-secret-here"
   Copy the printed value into the matching *_HASH env var. */
import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';

export function hashSecret(secret, N = 16384) {
  const salt = randomBytes(16);
  const key = scryptSync(String(secret), salt, 32, { N, r: 8, p: 1 });
  return 'scrypt$' + N + '$' + salt.toString('hex') + '$' + key.toString('hex');
}
export function verifySecret(secret, stored) {
  try {
    const p = String(stored).split('$'); if (p[0] !== 'scrypt') return false;
    const key = scryptSync(String(secret), Buffer.from(p[2], 'hex'), 32, { N: +p[1], r: 8, p: 1 });
    const a = Buffer.from(p[3], 'hex');
    return a.length === key.length && timingSafeEqual(a, key);
  } catch { return false; }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const secret = process.argv[2];
  if (!secret) { console.error('Usage: node scripts/hash.mjs "your-secret"'); process.exit(1); }
  console.log(hashSecret(secret));
}
