import React from 'react';
import { BrowserRouter, Navigate, Route, Routes as RouterRoutes } from 'react-router-dom';

import Logon from './pages/Logon';
import Register from './pages/Register';
import Profile from './pages/Profile';
import NewIncident from './pages/NewIncident';
import { readSession } from './services/session';

function RequireSession({ children }) {
    return readSession() ? children : <Navigate to="/" replace />;
}

export default function Routes() {
    return (
        <BrowserRouter>
            <RouterRoutes>
                <Route path="/" element={<Logon />} />
                <Route path="/register" element={<Register />} />

                <Route path="/profile" element={<RequireSession><Profile /></RequireSession>} />
                <Route path="/incidents/new" element={<RequireSession><NewIncident /></RequireSession>} />
            </RouterRoutes>
        </BrowserRouter>
    );
}