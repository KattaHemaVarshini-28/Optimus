const { backendApiUrl: configuredOrigin = '' } = require('./telemetry-config');

const DEFAULT_BACKEND_ORIGIN = 'https://cheatingdaddy.com';
const backendOrigin = (configuredOrigin || DEFAULT_BACKEND_ORIGIN).replace(/\/+$/, '');
const backendApiBase = `${backendOrigin}/api`;
const dashboardUrl = `${backendOrigin}/dashboard`;

let backendWebSocketUrl = '';
if (backendOrigin) {
    const url = new URL('/api/v1/stream', backendOrigin);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    backendWebSocketUrl = url.href;
}

function apiUrl(route) {
    const normalized = route.startsWith('/') ? route : `/${route}`;
    return `${backendApiBase}${normalized}`;
}

module.exports = {
    backendOrigin,
    backendApiUrl: backendOrigin,
    backendApiBase,
    backendWebSocketUrl,
    dashboardUrl,
    apiUrl,
};
