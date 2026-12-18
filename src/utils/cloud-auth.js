const path = require('node:path');
const { pathToFileURL } = require('node:url');

const { backendApiBase: API_BASE, dashboardUrl, apiUrl } = require('./backend-config');
class AuthError extends Error {}

function createCloudAuth({ store, fetchImpl = fetch }) {
    let session = null;
    let latestBilling = null;
    let queue = Promise.resolve();
    const serial = task => {
        const pending = queue.then(task, task);
        queue = pending.catch(() => {});
        return pending;
    };
    const publicState = () => ({
        user: session
            ? {
                  id: session.user.id,
                  email: session.user.email,
                  plan: session.user.plan || latestBilling?.plan || null,
              }
            : null,
        billing: session ? latestBilling : null,
        dashboardUrl,
    });
    async function clear() {
        session = null;
        latestBilling = null;
        if (!store.updateConfig('cloudAuth', null)) throw new AuthError('Could not clear your saved login.');
    }
    function validSession(value) {
        return (
            value &&
            typeof value.accessToken === 'string' &&
            typeof value.refreshToken === 'string' &&
            Number.isFinite(value.expiresAt) &&
            typeof value.user?.id === 'string' &&
            typeof value.user?.email === 'string'
        );
    }
    async function load() {
        if (!API_BASE) {
            session = null;
            latestBilling = null;
            return;
        }
        // Re-read so deleting the config directory cannot leave an old login in memory.
        const value = store.getConfig().cloudAuth;
        session = validSession(value) ? value : null;
        if (!session) latestBilling = null;
    }
    async function save(value) {
        if (!validSession(value)) throw new AuthError('Login could not be completed. Please try again.');
        if (value.billing && typeof value.billing === 'object') {
            latestBilling = value.billing;
        }
        session = {
            user: {
                id: value.user.id,
                email: value.user.email,
                plan: typeof value.user.plan === 'string' ? value.user.plan : latestBilling?.plan || undefined,
            },
            accessToken: value.accessToken,
            refreshToken: value.refreshToken,
            expiresAt: value.expiresAt,
        };
        if (!store.updateConfig('cloudAuth', session)) {
            session = null;
            latestBilling = null;
            throw new AuthError('Your login could not be saved. Please try again.');
        }
    }
    async function api(route, body, accessToken) {
        if (!API_BASE) throw new AuthError('Cloud is not configured in this build.');
        let response;
        try {
            response = await fetchImpl(apiUrl(route), {
                method: body === undefined ? 'GET' : 'POST',
                headers: { 'Content-Type': 'application/json', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
                body: body === undefined ? undefined : JSON.stringify(body),
                signal: AbortSignal.timeout(15000),
                redirect: 'error',
            });
        } catch {
            throw new AuthError('Could not connect. Check your connection and try again.');
        }
        let data;
        try {
            data = await response.json();
        } catch {
            throw new AuthError('The login service is unavailable. Please try again.');
        }
        if (!response.ok) {
            const messages = {
                invalid_code: 'That code is incorrect or expired. Please try again or request a new code.',
                invalid_email: 'Enter a valid email address.',
                rate_limited: 'Too many attempts. Please wait a minute before trying again.',
                auth_not_configured: 'Login is not configured yet.',
                invalid_session: 'Your session expired. Please log in again.',
                unauthorized: 'Please log in again.',
                account_blocked: 'Your account has been blocked.',
            };
            const code = data?.error?.code;
            const error = new AuthError(messages[code] || data?.error?.message || 'The login service is unavailable. Please try again.');
            error.status = response.status;
            error.code = code;
            throw error;
        }
        return data;
    }
    function emailValue(value) {
        const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
        if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AuthError('Enter a valid email address.');
        return email;
    }
    async function refresh() {
        try {
            await save(await api('/v1/auth/refresh', { refreshToken: session.refreshToken }));
        } catch (error) {
            if (error.status === 401) await clear();
            throw error;
        }
    }
    return {
        resetLocalData: beforeReset =>
            serial(async () => {
                await beforeReset?.();
                session = null;
                latestBilling = null;
                store.clearAllData();
            }),
        // Main-process only: never registered as an IPC action.
        userId: () => session?.user.id || null,
        accessToken: () =>
            serial(async () => {
                if (!API_BASE) throw new AuthError('Cloud is not configured in this build.');
                await load();
                if (!session) throw new AuthError('Please log in first.');
                if (session.expiresAt <= Date.now() / 1000 + 60) await refresh();
                return session.accessToken;
            }),
        status: () =>
            serial(async () => {
                await load();
                if (!session) return publicState();
                try {
                    if (session.expiresAt <= Date.now() / 1000 + 60) await refresh();
                    const { user, billing } = await api('/v1/me', undefined, session.accessToken);
                    if (!user || user.id !== session.user.id) {
                        await clear();
                        return publicState();
                    }
                    latestBilling = billing && typeof billing === 'object' ? billing : null;
                    if (typeof user.plan === 'string' && session.user.plan !== user.plan) {
                        session = {
                            ...session,
                            user: { ...session.user, email: user.email || session.user.email, plan: user.plan },
                        };
                    }
                    return publicState();
                } catch (error) {
                    if (error.status === 401) {
                        await clear();
                        return publicState();
                    }
                    throw error; // Keep the encrypted session on transient network errors.
                }
            }),
        sendCode: email =>
            serial(async () => {
                const result = await api('/v1/auth/start', { email: emailValue(email) });
                return { resendAfter: Number.isFinite(result.resendAfter) ? result.resendAfter : 60 };
            }),
        verifyCode: (email, code) =>
            serial(async () => {
                if (typeof code !== 'string' || !/^\d{6}$/.test(code)) throw new AuthError('Enter the six-digit code from your email.');
                const value = await api('/v1/auth/verify', { email: emailValue(email), code });
                await save(value);
                return publicState();
            }),
        logout: () =>
            serial(async () => {
                await load();
                try {
                    if (session) {
                        if (session.expiresAt <= Date.now() / 1000 + 60) await refresh();
                        await api('/v1/auth/logout', {}, session.accessToken);
                    }
                } finally {
                    await clear();
                }
                return publicState();
            }),
    };
}

function setupCloudAuthIpc({ ipcMain, store, getMainWindow, track = () => {} }) {
    const service = createCloudAuth({ store });
    const trustedUrl = pathToFileURL(path.join(__dirname, '../index.html')).href;
    for (const [channel, action] of Object.entries({
        'auth:status': () => service.status(),
        'auth:send-code': email => service.sendCode(email),
        'auth:verify-code': (email, code) => service.verifyCode(email, code),
        'auth:logout': () => service.logout(),
    })) {
        ipcMain.handle(channel, async (event, ...args) => {
            const window = getMainWindow();
            if (
                !window ||
                window.isDestroyed() ||
                event.sender !== window.webContents ||
                event.senderFrame !== window.webContents.mainFrame ||
                event.senderFrame.url !== trustedUrl
            ) {
                return { success: false, error: 'Login is unavailable in this window.' };
            }
            try {
                const data = await action(...args);
                const eventName = {
                    'auth:send-code': 'auth_code_requested',
                    'auth:verify-code': 'auth_login_succeeded',
                    'auth:logout': 'auth_logout_succeeded',
                }[channel];
                if (eventName) track(eventName);
                return { success: true, data };
            } catch (error) {
                track('auth_failed', { action: channel.slice(5), status: error.status });
                return {
                    success: false,
                    error: error instanceof AuthError ? error.message : 'Login could not be completed. Please try again.',
                    code: error instanceof AuthError ? error.code : undefined,
                };
            }
        });
    }
    return service;
}
module.exports = { createCloudAuth, setupCloudAuthIpc };
