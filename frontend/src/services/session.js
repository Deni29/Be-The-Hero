const key = 'be-the-hero-session';

export function clearSession() {
    sessionStorage.removeItem(key);
    // Remove credentials retained by the previous ID-based frontend.
    localStorage.removeItem('ongId');
    localStorage.removeItem('ongName');
}

export function readSession() {
    try {
        const session = JSON.parse(sessionStorage.getItem(key));
        if (session && /^[a-f0-9]{64}$/.test(session.token) &&
            typeof session.name === 'string' && Number.isFinite(session.expiresAt) &&
            session.expiresAt > Date.now()) return session;
    } catch { /* Corrupt or invalid local state is treated as signed out. */ }
    clearSession();
    return null;
}

export function saveSession({ token, name, expiresAt }) {
    clearSession();
    sessionStorage.setItem(key, JSON.stringify({ token, name, expiresAt }));
    if (!readSession()) throw new Error('Invalid server session.');
}

export function authenticatedOptions() {
    const session = readSession();
    return { headers: { Authorization: session ? `Bearer ${session.token}` : '' } };
}
