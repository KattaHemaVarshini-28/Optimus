export const DEFAULT_DASHBOARD_URL = 'https://cheatingdaddy.com/dashboard';

export const BILLING_ERROR_CODES = new Set([
    'trial_exhausted',
    'trial_cooldown',
    'trial_limit_reached',
    'payment_required',
    'usage_limit_reached',
]);

export function isBillingErrorCode(code) {
    return typeof code === 'string' && BILLING_ERROR_CODES.has(code);
}

export function formatMinutes(totalMinutes) {
    const mins = Math.max(0, Math.round(Number(totalMinutes) || 0));
    if (mins < 60) return `${mins} min`;
    const hours = Math.floor(mins / 60);
    const rem = mins % 60;
    return rem === 0 ? `${hours} hr${hours === 1 ? '' : 's'}` : `${hours} hr ${rem} min`;
}

export function formatCooldownClock(seconds) {
    const secs = Math.max(0, Math.ceil(Number(seconds) || 0));
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
}

export function getCooldownRemainingSeconds(billing, nowMs = Date.now()) {
    const endsAt = billing?.trial?.cooldownEndsAt;
    if (Number.isFinite(endsAt) && endsAt > 0) {
        return Math.max(0, Math.ceil(endsAt - nowMs / 1000));
    }
    return Math.max(0, Math.round(Number(billing?.trial?.cooldownRemainingSeconds) || 0));
}

/**
 * Plan status for the UI. The server sends the wording and numbers in `billing.display`
 * (limits, prices and messages all live on the server); the app only adds the live cooldown clock.
 */
export function getPlanPresentation(billing, nowMs = Date.now()) {
    if (!billing) return null;
    const display = billing.display || {};
    const cooldownSeconds = billing.trial?.eligible ? getCooldownRemainingSeconds(billing, nowMs) : 0;
    const detail = typeof display.detail === 'string' ? display.detail : '';

    return {
        badge: typeof display.badge === 'string' && display.badge ? display.badge : 'Cloud',
        tone: typeof display.tone === 'string' ? display.tone : 'neutral',
        detail: cooldownSeconds > 0 ? `${detail} · Cooldown ${formatCooldownClock(cooldownSeconds)}` : detail,
        actionLabel: typeof display.actionLabel === 'string' && display.actionLabel ? display.actionLabel : 'Open Dashboard',
        canStart: cooldownSeconds > 0 ? false : typeof display.canStart === 'boolean' ? display.canStart : Boolean(billing.canStartCloud),
        cooldownSeconds,
    };
}
