// Keep legacy ONG IDs and incident relationships intact. NULL means locked account.
exports.up = async knex => {
    await knex.schema.alterTable('ongs', table => {
        table.string('password_hash', 255).nullable();
    });
    await knex.schema.createTable('sessions', table => {
        table.string('token_hash', 64).primary();
        table.string('ong_id').notNullable().references('id').inTable('ongs').onDelete('CASCADE');
        table.bigInteger('expires_at').notNullable().index();
        table.index('ong_id');
    });
};

// Do not provide a downgrade to the original insecure ID-as-credential model.
exports.down = async () => {
    throw new Error('Unsafe auth downgrade: restore a verified backup offline instead.');
};
