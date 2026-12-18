// Only operational metadata is allowed to leave the app.
const codes = new Set([
    'app_ready',
    'cloud_connect',
    'cloud_ready',
    'cloud_closed',
    'cloud_failure',
    'audio_backlog',
    'audio_network_backlog',
    'capture_failure',
    'auth_failure',
    'sentry_test',
    'renderer_failure',
    'child_process_failure',
]);
function metadata(data = {}) {
    const out = {};
    for (const key of ['queuedBytes', 'bufferedBytes', 'closeCode', 'status', 'exitCode']) {
        if (Number.isFinite(data[key])) out[key] = data[key];
    }
    if (['mic', 'system'].includes(data.source)) out.source = data.source;
    return out;
}
function frame(f) {
    const raw = String(f.filename || '')
        .split(/[?#]/)[0]
        .replace(/\\/g, '/');
    const start = raw.lastIndexOf('/src/');
    const modules = raw.lastIndexOf('/node_modules/');
    return {
        filename: start >= 0 ? `app:///${raw.slice(start + 1)}` : modules >= 0 ? `app:///${raw.slice(modules + 1)}` : 'external',
        function: typeof f.function === 'string' ? f.function.replace(/[^a-zA-Z0-9_.$<> ]/g, '').slice(0, 120) : undefined,
        lineno: f.lineno,
        colno: f.colno,
        in_app: f.in_app,
    };
}
function beforeSend(event, hint = {}) {
    hint.attachments = [];
    const code = codes.has(event.tags?.diagnostic) ? event.tags.diagnostic : 'application_error';
    return {
        event_id: event.event_id,
        timestamp: event.timestamp,
        platform: event.platform,
        release: event.release,
        environment: event.environment,
        level: event.level,
        message: code,
        tags: {
            diagnostic: code,
            platform: ['darwin', 'win32', 'linux'].includes(event.tags?.platform) ? event.tags.platform : undefined,
            electron: /^[0-9.]+$/.test(event.tags?.electron || '') ? event.tags.electron : undefined,
        },
        extra: metadata(event.extra),
        exception: event.exception
            ? {
                  values: (event.exception.values || []).map(e => ({
                      type: ['Error', 'TypeError', 'ReferenceError', 'RangeError', 'SyntaxError', 'UnhandledRejection'].includes(e.type)
                          ? e.type
                          : 'Error',
                      value: code,
                      stacktrace: e.stacktrace ? { frames: (e.stacktrace.frames || []).map(frame) } : undefined,
                  })),
              }
            : undefined,
        breadcrumbs: (event.breadcrumbs || [])
            .filter(b => codes.has(b.message))
            .map(b => ({
                timestamp: b.timestamp,
                category: 'diagnostic',
                message: b.message,
                level: b.level,
                data: metadata(b.data),
            })),
    };
}
function beforeSendLog(log) {
    if (!codes.has(log.message)) return null;
    return { ...log, attributes: metadata(log.attributes) };
}
module.exports = { codes, metadata, beforeSend, beforeSendLog };
