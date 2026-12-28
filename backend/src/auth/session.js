const { randomBytes, createHash } = require('node:crypto');
const db = require('../database/connection');
const TTL = 8 * 60 * 60 * 1000;
const hashToken = token => createHash('sha256').update(token).digest('hex');

async function createSession(ong, observedPasswordHash) {
    const token = randomBytes(32).toString('hex');
    const expiresAt = Date.now() + TTL;
    // Recheck password hash inside the transaction so a concurrent reset cannot
    // issue a session using a previously verified password.
    const created = await db.transaction(async trx => {
        const current = await trx('ongs').where({ id: ong.id }).select('password_hash').first();
        if (!current || current.password_hash !== observedPasswordHash) return false;
        await trx('sessions').where('expires_at', '<=', Date.now()).delete();
        await trx('sessions').insert({ token_hash: hashToken(token), ong_id: ong.id, expires_at: expiresAt });
        return true;
    });
    return created ? { token, expiresAt } : null;
}

module.exports = { createSession, hashToken };
