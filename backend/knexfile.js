// SQLite is the only database implemented by this project.
const environment = process.env.NODE_ENV || 'development';
if (['production', 'staging'].includes(environment) && !process.env.DATABASE_PATH) {
    throw new Error('Set DATABASE_PATH explicitly in staging/production.');
}

const sqlite = {
    client: 'better-sqlite3',
    connection: {
        filename: process.env.DATABASE_PATH || './src/database/local.sqlite'
    },
    migrations: {
        directory: './src/database/migrations'
    },
    useNullAsDefault: true,
    pool: {
        afterCreate: (db, done) => {
            try {
                db.pragma('foreign_keys = ON');
                done(null, db);
            } catch (error) { done(error, db); }
        }
    }
};

module.exports = { development: sqlite, test: sqlite, staging: sqlite, production: sqlite };
