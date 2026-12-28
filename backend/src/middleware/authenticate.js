const db = require('../database/connection');
const { hashToken } = require('../auth/session');

module.exports = async function authenticate(request, response, next) {
    response.set('Cache-Control', 'no-store');
    const match = /^Bearer ([a-f0-9]{64})$/i.exec(request.get('authorization') || '');
    if (!match) return response.status(401).json({ error: 'Authentication required.' });
    const tokenHash = hashToken(match[1]);
    const session = await db('sessions').where({ token_hash: tokenHash })
        .where('expires_at', '>', Date.now()).first('ong_id');
    if (!session) return response.status(401).json({ error: 'Authentication required.' });
    request.auth = { ongId: session.ong_id, tokenHash };
    return next();
};
