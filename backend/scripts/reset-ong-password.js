// Offline administrative command. Only run after independent ownership verification.
const { existsSync } = require('node:fs');
const { hashPassword, validPassword } = require('../src/auth/password');

async function main() {
    const [, , id, confirmation] = process.argv;
    if (!id || confirmation !== '--verified-owner' || !process.env.DATABASE_PATH ||
        !existsSync(process.env.DATABASE_PATH) || process.stdin.isTTY) {
        throw new Error('Requires an existing DATABASE_PATH, ONG ID, --verified-owner and password via stdin.');
    }
    const chunks = [];
    let length = 0;
    for await (const chunk of process.stdin) {
        length += chunk.length;
        if (length > 128) throw new Error('Invalid password length.');
        chunks.push(chunk);
    }
    const password = Buffer.concat(chunks).toString('utf8');
    if (!validPassword(password)) throw new Error('Password must contain at least 12 characters and at most 128 UTF-8 bytes.');
    const hash = await hashPassword(password);
    const db = require('../src/database/connection');
    try {
        await db.transaction(async trx => {
            const updated = await trx('ongs').where({ id }).update({ password_hash: hash });
            if (updated !== 1) throw new Error('ONG not found.');
            await trx('sessions').where({ ong_id: id }).delete();
        });
        console.log('Password set and existing sessions revoked.');
    } finally {
        await db.destroy();
    }
}

main().catch(error => {
    // Do not log the password/hash or database query parameters.
    console.error('Password reset failed:', error.code || error.name);
    process.exitCode = 1;
});
