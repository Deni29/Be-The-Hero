const express = require('express'); // a const express acaba recebendo todas funcionalidades do express
const cors = require('cors'); // determina quem tera acesso a aplicação
const routes = require('./routes'); // ./ referência a mesma pasta do arquivo index

const app = express(); // a aplicação

app.use(cors({ exposedHeaders: ['X-Total-Count'] }));
app.use(express.json()); // todas as requisições teram o corpo json
app.use(routes);

// Express 4 does not forward rejected async route handlers automatically.
app.use((err, request, response, next) => {
    if (response.headersSent) return next(err);
    console.error('Request failed:', err.code || err.name);
    const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 500 ? err.status : 500;
    return response.status(status).json({ error: status < 500 ? 'Invalid request.' : 'Internal server error.' });
});

if (require.main === module) {
    app.listen(Number(process.env.PORT) || 3333);
}

module.exports = app;
