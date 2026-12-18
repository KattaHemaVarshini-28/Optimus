const Sentry = require('@sentry/electron/main');
const { app } = require('electron');
const { codes, metadata, beforeSend, beforeSendLog } = require('./diagnostics-policy');
const analytics = require('./analytics');
const telemetryConfig = require('./telemetry-config');
const eventNames = {
    audio_backlog: 'audio_backlog',
    audio_network_backlog: 'audio_network_backlog',
    capture_failure: 'capture_failed',
    renderer_failure: 'renderer_failed',
    child_process_failure: 'child_process_failed',
};
let initialized = false;
function init() {
    if (initialized || !telemetryConfig.sentryDsn) return;
    Sentry.init({
        dsn: telemetryConfig.sentryDsn,
        release: `cheating-daddy@${app.getVersion()}`,
        environment: app.isPackaged ? 'production' : 'development',
        sendDefaultPii: false,
        initialScope: { tags: { platform: process.platform, electron: process.versions.electron } },
        dataCollection: { userInfo: false },
        enableLogs: true,
        attachScreenshot: false,
        tracesSampleRate: 0,
        maxBreadcrumbs: 40,
        // No console, network bodies, source context, local variables, or native memory dumps.
        integrations: defaults =>
            defaults.filter(i =>
                ['OnUncaughtException', 'OnUnhandledRejection', 'PreloadInjection', 'NormalizePaths', 'EventFilters', 'FunctionToString'].includes(
                    i.name
                )
            ),
        beforeBreadcrumb: b => (codes.has(b.message) ? { ...b, data: metadata(b.data) } : null),
        beforeSend,
        beforeSendLog,
    });
    initialized = true;
}
function record(code, data = {}, error = false) {
    if (eventNames[code]) analytics.capture(eventNames[code], data);
    if (!initialized || !codes.has(code)) return;
    try {
        const safe = metadata(data);
        Sentry.addBreadcrumb({ category: 'diagnostic', message: code, level: error ? 'error' : 'info', data: safe });
        Sentry.logger[error ? 'error' : 'info'](code, safe);
        if (error) Sentry.captureException(new Error(code), { tags: { diagnostic: code }, extra: safe });
    } catch {
        /* Diagnostics must never interrupt capture or authentication. */
    }
}
module.exports = { init, record, flush: () => Sentry.flush(2000) };
