(() => {
    if (!require('./utils/telemetry-config').sentryDsn) return;
    const Sentry = require('@sentry/electron/renderer');
    const { beforeSend } = require('./utils/diagnostics-policy');
    Sentry.init({
        sendDefaultPii: false,
        tracesSampleRate: 0,
        integrations: defaults =>
            defaults.filter(i => ['GlobalHandlers', 'BrowserApiErrors', 'FunctionToString', 'ScopeToMain', 'InboundFilters'].includes(i.name)),
        beforeBreadcrumb: () => null,
        beforeSend,
    });
})();
