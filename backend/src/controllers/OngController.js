const connection = require('../database/connection');
const { randomUUID } = require('node:crypto');
const { validPassword, hashPassword } = require('../auth/password');

const text = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;

module.exports = {
    async index(_request, response) {
        // Public directory: explicitly select the existing public fields, never credentials.
        return response.json(await connection('ongs').select('id', 'name', 'email', 'whatsapp', 'city', 'uf'));
    },

    async create(request, response) {
        const { name, email, whatsapp, city, uf, password } = request.body || {};
        if (!text(name, 120) || !text(email, 254) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
            !text(whatsapp, 30) || !/^\+?[\d\s()-]{7,30}$/.test(whatsapp) ||
            !text(city, 120) || typeof uf !== 'string' || !/^[a-z]{2}$/i.test(uf) || !validPassword(password)) {
            return response.status(400).json({ error: 'Invalid registration data or password.' });
        }
        const id = randomUUID();
        await connection('ongs').insert({
            id, name: name.trim(), email: email.trim(), whatsapp: whatsapp.trim(), city: city.trim(),
            uf: uf.toUpperCase(), password_hash: await hashPassword(password)
        });
        response.set('Cache-Control', 'no-store');
        return response.json({ id });
    }
};
