const { randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const derive = promisify(scrypt);
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const dummySalt = Buffer.alloc(16);
let inFlight = 0;
async function deriveKey(password, salt) {
    // Bound expensive work per process even when attempts come from many IPs.
    if (inFlight >= 4) {
        throw Object.assign(new Error('Credential processing busy.'), { status: 429 });
    }
    inFlight++;
    try { return await derive(password, salt, 64, options); }
    finally { inFlight--; }
}

function validPassword(password) {
    return typeof password === 'string' && Array.from(password).length >= 12 &&
        Buffer.byteLength(password, 'utf8') <= 128;
}
async function hashPassword(password) {
    if (!validPassword(password)) throw new TypeError('Password must contain at least 12 characters and at most 128 UTF-8 bytes.');
    const salt = randomBytes(16);
    const key = await deriveKey(password, salt);
    return `scrypt:v1:${salt.toString('hex')}:${key.toString('hex')}`;
}
async function verifyPassword(password, stored) {
    if (!validPassword(password)) return false;
    const match = typeof stored === 'string' && /^scrypt:v1:([a-f0-9]{32}):([a-f0-9]{128})$/.exec(stored);
    const salt = match ? Buffer.from(match[1], 'hex') : dummySalt;
    const expected = match ? Buffer.from(match[2], 'hex') : Buffer.alloc(64);
    const actual = await deriveKey(password, salt);
    return timingSafeEqual(expected, actual) && Boolean(match);
}

module.exports = { validPassword, hashPassword, verifyPassword };
