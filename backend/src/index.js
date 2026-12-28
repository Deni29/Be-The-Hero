const express = require('express');
const cors = require('cors');
const routes = require('./routes');
const app = express();

const production = process.env.NODE_ENV === 'production';
const configuredOrigins = (process.env.CORS_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean);
if (production && (!process.env.DATABASE_PATH || !configuredOrigins.length ||
    configuredOrigins.some(origin => {
        try { const url = new URL(origin); return url.protocol !== 'https:' || url.origin !== origin; }
        catch { return true; }
    }))) {
    throw new Error('Production requires DATABASE_PATH and an explicit HTTPS CORS_ORIGINS allowlist.');
}

app.disable('x-powered-by');
app.use(cors({
    exposedHeaders: ['X-Total-Count'],
    origin(origin, callback) {
        if (!origin || configuredOrigins.includes(origin) ||
            (!production && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))) {
            return callback(null, true);
        }
        const error = new Error('Origin not allowed.');
        error.status = 403;
        return callback(error);
    }
}));
app.use(express.json({ limit: '16kb' }));
app.use(routes);

app.use((err, request, response, next) => {
    if (response.headersSent) return next(err);
    const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 500 ? err.status : 500;
    if (status === 500) console.error('Request failed:', err.code || err.name);
    return response.status(status).json({ error: status < 500 ? 'Invalid request.' : 'Internal server error.' });
});

if (require.main === module) {
    app.listen(Number(process.env.PORT) || 3333, process.env.HOST || '127.0.0.1');
}

module.exports = app;
