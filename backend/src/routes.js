const express = require('express');

const OngController = require('./controllers/OngController');
const IncidentController = require('./controllers/IncidentController');
const ProfileController = require('./controllers/ProfileController');
const SessionController = require('./controllers/SessionController');

const routes = express.Router();
const asyncRoute = handler => (request, response, next) => {
    Promise.resolve(handler(request, response)).catch(next);
};

routes.post('/sessions', asyncRoute(SessionController.create));

routes.get('/ongs', asyncRoute(OngController.index)); // rota para listagem das ongs cadastradas
routes.post('/ongs', asyncRoute(OngController.create)); // rota para criar nova ong

routes.get('/profile', asyncRoute(ProfileController.index));

routes.get('/incidents', asyncRoute(IncidentController.index));
routes.post('/incidents', asyncRoute(IncidentController.create));
routes.delete('/incidents/:id', asyncRoute(IncidentController.delete));

module.exports = routes;