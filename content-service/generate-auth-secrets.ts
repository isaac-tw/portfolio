import { createHash, randomBytes } from 'node:crypto';

const password = randomBytes(24).toString('base64url');
const salt = randomBytes(16).toString('hex');
const hash = createHash('sha256').update(`${salt}:${password}`).digest('hex');
const sessionKey = randomBytes(32).toString('hex');

process.stdout.write([
  `Shared password: ${password}`,
  `AUTH_PASSWORD_SALT=${salt}`,
  `AUTH_PASSWORD_HASH=${hash}`,
  `AUTH_SESSION_KEY=${sessionKey}`,
  'PUBLIC_ORIGIN=https://www.isaac-tw.dev'
].join('\n') + '\n');
