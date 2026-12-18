const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { PostHog } = require('posthog-node');
const telemetryConfig = require('./telemetry-config');
const events = new Set([
    'app_launched',
    'app_quit',
    'auth_code_requested',
    'auth_login_succeeded',
    'auth_logout_succeeded',
    'auth_failed',
    'audio_backlog',
    'audio_network_backlog',
    'capture_failed',
    'renderer_failed',
    'child_process_failed',
    'local_session_start_requested',
    'local_session_started',
    'local_session_start_failed',
    'local_session_ended',
    'analytics_test',
]);
function properties(input = {}) {
    const output = {};
    for (const key of ['durationMs', 'queuedBytes', 'bufferedBytes', 'closeCode', 'status', 'exitCode']) {
        if (Number.isFinite(input[key])) output[key] = input[key];
    }
    const enums = {
        source: ['mic', 'system'],
        audioMode: ['speaker_only', 'mic_only', 'both'],
        action: ['send-code', 'verify-code', 'logout', 'status'],
        reason: ['user', 'disconnected'],
    };
    for (const [key, values] of Object.entries(enums)) if (values.includes(input[key])) output[key] = input[key];
    return output;
}
function createAnalytics(config = telemetryConfig) {
    let client,
        distinctId,
        common,
        stopped = false;
    return {
        init(app, Client = PostHog) {
            if (client || !config.posthogToken) return;
            try {
                const file = path.join(app.getPath('userData'), 'analytics-id.json');
                try {
                    const value = JSON.parse(fs.readFileSync(file, 'utf8')).id;
                    if (/^[0-9a-f-]{36}$/.test(value)) distinctId = value;
                } catch {}
                if (!distinctId) {
                    distinctId = randomUUID();
                    fs.mkdirSync(path.dirname(file), { recursive: true });
                    fs.writeFileSync(file, JSON.stringify({ id: distinctId }), { mode: 0o600 });
                }
                common = {
                    app_version: app.getVersion(),
                    electron_version: process.versions.electron,
                    platform: process.platform,
                    environment: app.isPackaged ? 'production' : 'development',
                    $process_person_profile: false,
                };
                client = new Client(config.posthogToken, {
                    host: config.posthogHost || 'https://us.i.posthog.com',
                    isServer: false,
                    disableGeoip: true,
                    enableLocalEvaluation: false,
                    flushAt: 20,
                    flushInterval: 5000,
                    maxQueueSize: 200,
                    requestTimeout: 2000,
                    fetchRetryCount: 1,
                });
                client.on('error', () => {});
            } catch {
                client = undefined;
            }
        },
        capture(event, input) {
            if (!client || stopped || !events.has(event)) return;
            try {
                client.capture({ distinctId, event, properties: { ...common, ...properties(input) } });
            } catch {}
        },
        async shutdown() {
            if (!client || stopped) return;
            stopped = true;
            try {
                await client.shutdown(2000);
            } catch {}
        },
    };
}
module.exports = { ...createAnalytics(), createAnalytics, properties };
