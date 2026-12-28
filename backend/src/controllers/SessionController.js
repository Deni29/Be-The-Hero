const connection = require('../database/connection');
const { validPassword, verifyPassword } = require('../auth/password');
const { createSession } = require('../auth/session');

module.exports = {
    async create(request, response) {
        response.set('Cache-Control', 'no-store');
        const { id, password } = request.body || {};
        const invalid = () => response.status(401).json({ error: 'Invalid credentials.' });
        if (typeof id !== 'string' || !/^[a-f0-9-]{8,36}$/i.test(id) || !validPassword(password)) return invalid();

        const ong = await connection('ongs').where({ id }).first('id', 'name', 'password_hash');
        if (!await verifyPassword(password, ong?.password_hash)) return invalid();
        const session = await createSession(ong, ong.password_hash);
        if (!session) return invalid();
        return response.json({ id: ong.id, name: ong.name, ...session });
    },
    async destroy(request, response) {
        await connection('sessions').where({ token_hash: request.auth.tokenHash }).delete();
        return response.status(204).send();
    }
};
