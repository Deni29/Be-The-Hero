const express = require('express');
const { rateLimit } = require('express-rate-limit');
const OngController = require('./controllers/OngController');
const IncidentController = require('./controllers/IncidentController');
const ProfileController = require('./controllers/ProfileController');
const SessionController = require('./controllers/SessionController');
const authenticate = require('./middleware/authenticate');

const routes = express.Router();
const asyncRoute = handler => (request, response, next) => {
    Promise.resolve(handler(request, response, next)).catch(next);
};
const credentialsLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many attempts. Try again later.' }
});

routes.post('/sessions', credentialsLimit, asyncRoute(SessionController.create));
routes.delete('/sessions', asyncRoute(authenticate), asyncRoute(SessionController.destroy));
routes.get('/ongs', asyncRoute(OngController.index));
routes.post('/ongs', credentialsLimit, asyncRoute(OngController.create));
routes.get('/profile', asyncRoute(authenticate), asyncRoute(ProfileController.index));
routes.get('/incidents', asyncRoute(IncidentController.index));
routes.post('/incidents', asyncRoute(authenticate), asyncRoute(IncidentController.create));
routes.delete('/incidents/:id', asyncRoute(authenticate), asyncRoute(IncidentController.delete));

module.exports = routes;
