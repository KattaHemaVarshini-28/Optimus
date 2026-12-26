import '../views/PermissionGate.js';
import { brandStyles } from '../brandStyles.js';
import { DEFAULT_DASHBOARD_URL, formatMinutes, isBillingErrorCode } from '../billingUtils.js';
import { html, css, LitElement } from '../../assets/lit-core-2.7.4.min.js';
import { MainView } from '../views/MainView.js';
import { CustomizeView } from '../views/CustomizeView.js';
import { HelpView } from '../views/HelpView.js';
import { HistoryView } from '../views/HistoryView.js';
import { AssistantView } from '../views/AssistantView.js';
import { OnboardingView } from '../views/OnboardingView.js';
import { AICustomizeView } from '../views/AICustomizeView.js';
import { FeedbackView } from '../views/FeedbackView.js';
import '../views/StartSessionDialog.js';

export class CheatingDaddyApp extends LitElement {
    static styles = [
        css`
            div,
            nav,
            button,
            h1,
            span {
                box-sizing: border-box;
                font-family: var(--font);
                margin: 0;
                padding: 0;
                cursor: default;
                user-select: none;
            }

            :host {
                display: block;
                width: 100%;
                height: 100vh;
                overflow: hidden;
                border-radius: 16px;
                background: transparent;
                color: var(--text-primary);
            }

            /* ── Full app shell: top navigation and content ── */

            .app-shell {
                background: var(--bg-app);
                display: flex;
                flex-direction: column;
                height: calc(100vh - 2px);
                margin: 1px;
                overflow: hidden;
                border: 2px solid rgba(255, 255, 255, 0.18);
                border-radius: 16px;
            }

            .drag-region {
                flex: 1;
                height: 100%;
                -webkit-app-region: no-drag;
            }

            .window-controls {
                display: flex;
                align-items: center;
                gap: 8px;
                z-index: 20;
                flex-shrink: 0;
                -webkit-app-region: no-drag;
            }

            .update-status-wrap {
                position: relative;
                display: inline-flex;
                align-items: center;
            }

            .update-loader-btn {
                width: 38px;
                height: 38px;
                border-radius: 50%;
                border: 1px solid var(--neutral-cfcfd7, #cfcfd7);
                background: linear-gradient(var(--neutral-ffffff, #ffffff), var(--neutral-eeeef2, #eeeef2));
                box-shadow:
                    inset 0 1px #fff,
                    0 2px 3px #1717170c;
                color: var(--neutral-555555, #555555);
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }

            :host-context([data-theme='dark']) .update-loader-btn {
                background: linear-gradient(180deg, #1b1b1f, #131317);
                border-color: #2c2c32;
                color: #d4d4dc;
                box-shadow:
                    inset 0 1px 0 #ffffff0d,
                    inset 0 -1px 0 #00000040,
                    0 2px 3px #00000045;
            }

            .update-spinner {
                width: 15px;
                height: 15px;
                border: 2px solid currentColor;
                border-right-color: transparent;
                border-radius: 50%;
                animation: update-spin 0.8s linear infinite;
            }

            @keyframes update-spin {
                to {
                    transform: rotate(360deg);
                }
            }

            @media (prefers-reduced-motion: reduce) {
                .update-spinner {
                    animation-duration: 2.4s;
                }
            }

            .update-restart-btn {
                height: 38px;
                padding: 0 12px;
                border-radius: 99px;
                border: 1px solid transparent;
                background: var(--accent, #4f46e5);
                color: #ffffff;
                font-size: 12px;
                font-weight: 600;
                display: inline-flex;
                align-items: center;
                gap: 6px;
                white-space: nowrap;
                cursor: pointer;
                transition: filter 0.15s ease;
            }

            .update-restart-btn:hover {
                filter: brightness(1.08);
            }

            :host-context([data-theme='dark']) .update-restart-btn {
                background: linear-gradient(180deg, #f7ff5c 0%, #e4ff00 54%, #c4dc00 100%);
                border: 0;
                color: #03050a;
                font-weight: 700;
                box-shadow:
                    inset 0 1px 0 rgba(255, 255, 255, 0.7),
                    0 0 20px -6px rgba(228, 255, 0, 0.65);
            }

            @media (max-width: 940px) {
                .update-restart-btn {
                    width: 38px;
                    padding: 0;
                    justify-content: center;
                }
                .update-restart-label {
                    display: none;
                }
            }

            .version-text {
                font-size: var(--font-size-xs);
                color: var(--text-muted);
                padding: var(--space-xs) var(--space-md);
            }

            /* ── Main content area ── */

            .content {
                flex: 1;
                min-height: 0;
                overflow: hidden;
                display: flex;
                flex-direction: column;
                background: transparent;
            }

            .app-shell.live {
                background: var(--bg-app);
            }
            .app-shell.live .content,
            .app-shell.live .live-bar {
                background: transparent;
            }

            /* Live mode top bar */
            .live-bar {
                position: relative;
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 0 var(--space-md);
                background: var(--bg-surface);
                border-bottom: 1px solid var(--border);
                height: 36px;
                -webkit-app-region: no-drag;
            }

            .live-bar-left {
                display: flex;
                align-items: center;
                -webkit-app-region: no-drag;
                z-index: 1;
            }

            .live-bar-back {
                display: flex;
                align-items: center;
                justify-content: center;
                color: var(--text-muted);
                cursor: pointer;
                background: none;
                border: none;
                padding: var(--space-xs);
                border-radius: var(--radius-sm);
                transition: color var(--transition);
            }

            .live-bar-back:hover {
                color: var(--text-primary);
            }

            .live-bar-back svg {
                width: 14px;
                height: 14px;
            }

            .live-brand {
                margin-left: 8px;
                font-family: 'Bangers', sans-serif;
                font-size: 22px;
                font-weight: 400;
                line-height: 1;
                color: var(--text-primary);
                white-space: nowrap;
                -webkit-app-region: no-drag;
            }

            .live-bar-right {
                display: flex;
                align-items: center;
                gap: var(--space-md);
                -webkit-app-region: no-drag;
                z-index: 1;
            }

            .live-bar button,
            .live-bar button svg,
            .live-bar button svg * {
                -webkit-app-region: no-drag;
            }

            .live-bar button svg {
                pointer-events: none;
            }

            .live-bar-text {
                font-size: var(--font-size-xs);
                color: var(--text-muted);
                font-family: var(--font-mono);
                white-space: nowrap;
            }

            .live-bar-text.clickable {
                cursor: pointer;
                transition: color var(--transition);
            }

            .live-bar-text.clickable:hover {
                color: var(--text-primary);
            }

            /* Content inner */
            .content-inner {
                flex: 1;
                min-height: 0;
                overflow-y: auto;
                overflow-x: hidden;
            }

            .content-inner.live {
                overflow: hidden;
                display: flex;
                flex-direction: column;
            }

            /* Onboarding fills everything */
            .fullscreen {
                position: fixed;
                inset: 0;
                z-index: 100;
                background: var(--neutral-ffffff, #ffffff);
                border-radius: 16px;
                overflow: hidden;
            }

            ::-webkit-scrollbar {
                width: 6px;
                height: 6px;
            }

            ::-webkit-scrollbar-track {
                background: transparent;
            }

            ::-webkit-scrollbar-thumb {
                background: var(--border-strong);
                border-radius: 3px;
            }

            ::-webkit-scrollbar-thumb:hover {
                background: var(--neutral-444444, #444444);
            }
        `,
        css`
            .app-shell,
            .fullscreen {
                border: 1px solid rgba(23, 23, 37, 0.16);
                box-shadow:
                    inset 0 1px 0 rgba(255, 255, 255, 0.75),
                    inset 0 -1px 0 rgba(23, 23, 37, 0.06);
            }
            .app-shell {
                position: relative;
                margin: 0;
                height: 100vh;
            }
            .app-shell::before,
            .fullscreen::before {
                content: '';
                position: absolute;
                inset: 0;
                border-radius: inherit;
                padding: 1px;
                background: linear-gradient(
                    142deg,
                    rgba(255, 255, 255, 0.6) 0%,
                    rgba(23, 23, 37, 0.1) 32%,
                    rgba(23, 23, 37, 0.08) 68%,
                    rgba(23, 23, 37, 0.14) 100%
                );
                -webkit-mask:
                    linear-gradient(#fff 0 0) content-box,
                    linear-gradient(#fff 0 0);
                -webkit-mask-composite: xor;
                mask:
                    linear-gradient(#fff 0 0) content-box,
                    linear-gradient(#fff 0 0);
                mask-composite: exclude;
                pointer-events: none;
                z-index: 9999;
            }
            :host-context([data-theme='dark']) .app-shell,
            :host-context([data-theme='dark']) .fullscreen {
                border: 1px solid rgba(255, 255, 255, 0.1);
                box-shadow:
                    inset 0 1px 0 rgba(255, 255, 255, 0.12),
                    inset 0 -1px 0 rgba(0, 0, 0, 0.45);
            }
            :host-context([data-theme='dark']) .app-shell::before,
            :host-context([data-theme='dark']) .fullscreen::before {
                background: linear-gradient(
                    142deg,
                    rgba(255, 255, 255, 0.22) 0%,
                    rgba(255, 255, 255, 0.09) 28%,
                    rgba(255, 255, 255, 0.04) 60%,
                    rgba(180, 215, 255, 0.13) 100%
                );
            }
            .version-text {
                font-family: var(--font-mono);
            }
            .live-bar {
                border-bottom: 1px solid var(--border);
            }
            .content-inner {
                min-width: 0;
            }
        `,
        brandStyles,
        css`
            .top-navigation {
                position: relative;
                z-index: 20;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                padding: 8px 16px 0;
                -webkit-app-region: no-drag;
                background: transparent;
                flex-shrink: 0;
            }
            .voice-toggle-btn {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                padding: 4px 10px;
                border-radius: 99px;
                border: 1px solid var(--border);
                background: transparent;
                color: var(--text-muted);
                font-size: 11px;
                font-family: var(--font-mono);
                cursor: pointer;
                white-space: nowrap;
                transition:
                    border-color var(--transition),
                    color var(--transition),
                    background var(--transition);
            }
            .voice-toggle-btn.active {
                color: var(--success, #22c55e);
                border-color: color-mix(in srgb, var(--success, #22c55e) 45%, var(--border));
                background: color-mix(in srgb, var(--success, #22c55e) 12%, transparent);
            }
            .voice-toggle-btn.muted {
                color: var(--warning, #eab308);
                border-color: color-mix(in srgb, var(--warning, #eab308) 45%, var(--border));
                background: color-mix(in srgb, var(--warning, #eab308) 10%, transparent);
            }
            .voice-toggle-btn svg {
                width: 12px;
                height: 12px;
                flex-shrink: 0;
            }
            .click-through-badge {
                font-size: 11px;
                font-family: var(--font-mono);
                color: var(--accent);
                border: 1px solid var(--border);
                border-radius: 99px;
                padding: 3px 9px;
                white-space: nowrap;
            }
            .app-shell.cloud-home {
                background: var(--bg-app);
            }
            .app-shell.cloud-home .top-navigation,
            .app-shell.cloud-home .content {
                background: transparent;
            }
            .navigation-meta {
                position: absolute;
                right: 20px;
                top: 58px;
                z-index: 10000;
                -webkit-app-region: no-drag;
            }

            .navigation-scroll {
                text-align: center;
                flex: 1;
                overflow-x: auto;
                min-width: 0;
                padding: 4px 0;
                -webkit-app-region: no-drag;
            }
            .segments {
                --brand-indigo: var(--accent);
                --brand-surface: #f2f2f2;
                font:
                    15px/1.6 Geist,
                    Arial,
                    sans-serif;
                white-space: nowrap;
            }
            .segments button {
                all: revert;
                box-sizing: border-box;
                font: inherit;
                cursor: pointer;
                color: inherit;
            }
            .segments button:focus-visible {
                outline: 2px solid var(--brand-indigo);
                outline-offset: 4px;
            }
            /* Copied verbatim from web/assets/brand.css: Selection and toggle. */
            .segments {
                display: inline-flex;
                gap: 4px;
                background: var(--brand-surface);
                padding: 4px;
                border-radius: 99px;
            }
            .segments button {
                border: 0;
                border-radius: 99px;
                background: none;
                padding: 8px 18px;
                font-size: 12px;
            }
            .segments button[aria-pressed='true'] {
                background: var(--neutral-ffffff, #ffffff);
                box-shadow: 0 1px 4px #00000015;
                color: var(--brand-indigo);
            }
            .segments {
                background: linear-gradient(180deg, var(--neutral-dedee3, #dedee3), var(--neutral-ededf0, #ededf0));
                border: 1px solid var(--neutral-d0d0d7, #d0d0d7);
                box-shadow:
                    inset 0 2px 4px #17171716,
                    0 1px 0 #fff;
                padding: 5px;
            }
            .segments button {
                border: 1px solid transparent;
                color: var(--neutral-616168, #616168);
                transition:
                    box-shadow 0.15s,
                    background 0.15s,
                    color 0.15s;
            }
            .segments button[aria-pressed='true'] {
                background: linear-gradient(
                    180deg,
                    var(--neutral-ffffff, #ffffff) 0%,
                    var(--neutral-f7f7f9, #f7f7f9) 48%,
                    var(--neutral-e5e5eb, #e5e5eb) 51%,
                    var(--neutral-f5f5f8, #f5f5f8) 100%
                );
                border-color: var(--neutral-c5c5d0, #c5c5d0);
                box-shadow:
                    inset 0 1px 0 #fff,
                    0 1px 2px #17171720,
                    0 3px 6px -3px #17171730;
                color: var(--brand-indigo);
                text-shadow: 0 1px 0 #fff;
            }
            @media (max-width: 760px) {
                .top-navigation {
                    padding: 8px 12px 0;
                    gap: 8px;
                }
            }
        `,
        css`
            .context-dialog {
                box-sizing: border-box;
                width: min(680px, calc(100% - 32px));
                max-height: calc(100% - 32px);
                overflow: auto;
                padding: 28px;
                border: 1px solid var(--neutral-d7d5e4, #d7d5e4);
                border-radius: 18px;
                color: var(--neutral-171717, #171717);
                background: linear-gradient(var(--neutral-ffffff, #ffffff), var(--neutral-fafafa, #fafafa));
                box-shadow: 0 20px 60px #0003;
                -webkit-app-region: no-drag;
            }
            .context-dialog::backdrop {
                background: #17172566;
            }
            .context-dialog h2 {
                margin: 0 0 20px;
                font-size: 22px;
                font-weight: 500;
            }
            .context-dialog textarea {
                box-sizing: border-box;
                width: 100%;
                height: 360px;
                resize: none;
            }
            .context-dialog p {
                font-size: 13px;
                line-height: 1.6;
                color: var(--neutral-666666, #666666);
            }
            .context-dialog .context-actions {
                display: flex;
                justify-content: space-between;
                gap: 16px;
                margin-top: 24px;
            }
            .context-dialog button.context-cancel {
                background: none;
                border: 0;
                box-shadow: none;
                text-shadow: none;
                padding: 6px 0;
            }
            .context-dialog .context-error {
                color: #b42318;
            }
            .live-billing-pill {
                font-size: 11px;
                font-family: var(--font-mono);
                color: var(--text-muted);
                white-space: nowrap;
            }
            .live-billing-pill.warning {
                color: #b45309;
            }
            .live-banner {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                padding: 8px 14px;
                font-size: 12px;
                border-bottom: 1px solid var(--border);
                flex-shrink: 0;
                flex-wrap: wrap;
            }
            .live-banner.warning {
                background: #fef3c7;
                color: #92400e;
            }
            .live-banner.ended {
                background: #fee2e2;
                color: #991b1b;
            }
            .live-banner-actions {
                display: flex;
                align-items: center;
                gap: 8px;
            }
            .live-banner button {
                border: 1px solid currentColor;
                border-radius: 99px;
                background: transparent;
                color: inherit;
                font-size: 11px;
                padding: 3px 10px;
                cursor: pointer;
            }
        `,
    ];

    static properties = {
        _contextDraft: { state: true },
        _contextSaving: { state: true },
        _contextError: { state: true },
        currentView: { type: String },
        statusText: { type: String },
        startTime: { type: Number },
        isRecording: { type: Boolean },
        sessionActive: { type: Boolean },
        selectedProfile: { type: String },
        selectedLanguage: { type: String },
        responses: { type: Array },
        currentResponseIndex: { type: Number },
        selectedScreenshotInterval: { type: String },
        selectedImageQuality: { type: String },
        layoutMode: { type: String },
        _viewInstances: { type: Object, state: true },
        _isClickThrough: { state: true },
        _awaitingNewResponse: { state: true },
        shouldAnimateResponse: { type: Boolean },
        _storageLoaded: { state: true },
        _cloudHomeSelected: { state: true },
        _whisperDownloading: { state: true },
        _localAiDownloadProgress: { state: true },
        _autoUpdateState: { state: true },
        _liveBilling: { state: true },
        _liveBillingWarning: { state: true },
        _sessionEndedInfo: { state: true },
        _voiceListening: { state: true },
    };

    constructor() {
        super();
        this.currentView = 'main';
        this.statusText = '';
        this.startTime = null;
        this.isRecording = false;
        this.sessionActive = false;
        this.selectedProfile = 'interview';
        this.selectedLanguage = 'en-US';
        this.selectedScreenshotInterval = '5';
        this.selectedImageQuality = 'medium';
        this.layoutMode = 'normal';
        this.responses = [];
        this.currentResponseIndex = -1;
        this._viewInstances = new Map();
        this._isClickThrough = false;
        this._awaitingNewResponse = false;
        this._currentResponseIsComplete = true;
        this.shouldAnimateResponse = false;
        this._storageLoaded = false;
        this._cloudHomeSelected = false;
        this._timerInterval = null;
        this._whisperDownloading = false;
        this._localAiDownloadProgress = { active: false, label: '', percentage: null };
        this._autoUpdateState = { status: 'idle', releaseName: null };
        this._liveBilling = null;
        this._liveBillingWarning = null;
        this._sessionEndedInfo = null;
        this._voiceListening = true;
        this._dashboardUrl = DEFAULT_DASHBOARD_URL;

        this._loadFromStorage();
    }

    async _loadFromStorage() {
        try {
            const [config, prefs] = await Promise.all([cheatingDaddy.storage.getConfig(), cheatingDaddy.storage.getPreferences()]);

            this.currentView = config.onboarded ? 'main' : 'onboarding';
            this.selectedProfile = prefs.selectedProfile || 'interview';
            this.selectedLanguage = prefs.selectedLanguage || 'en-US';
            this.selectedScreenshotInterval = prefs.selectedScreenshotInterval || '5';
            this.selectedImageQuality = prefs.selectedImageQuality || 'medium';
            this.layoutMode = config.layout || 'normal';

            this._storageLoaded = true;
            this.requestUpdate();
        } catch (error) {
            console.error('Error loading from storage:', error);
            this._storageLoaded = true;
            this.requestUpdate();
        }
    }

    connectedCallback() {
        super.connectedCallback();

        if (window.require) {
            const { ipcRenderer } = window.require('electron');

            const EDITABLE_SELECTOR =
                'input:not([type="range"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]), textarea, select, [contenteditable="true"]';

            const getDeepActiveElement = () => {
                let active = document.activeElement;
                while (active && active.shadowRoot && active.shadowRoot.activeElement) {
                    active = active.shadowRoot.activeElement;
                }
                return active;
            };

            this._onGlobalPointerDown = event => {
                const path = event.composedPath ? event.composedPath() : [event.target];
                const isLiveSettingsTrigger = path.some(el => el instanceof Element && el.matches('.live-bar-back[aria-haspopup="dialog"]'));
                if (!isLiveSettingsTrigger) {
                    ipcRenderer.send('live-settings-dismiss');
                }
                if (this._isLiveMode()) {
                    const isTextInput = path.some(el => el instanceof Element && el.id === 'textInput');
                    if (!isTextInput) {
                        ipcRenderer.send('stop-free-typing');
                    }
                    return;
                }

                // On Home/Settings views: stay focusable=false for all buttons/tabs/bars so clicking Start Session
                // or nav tabs never steals focus or exits fullscreen; only enable focus when clicking an editable field.
                clearTimeout(this._focusableTimer);
                const isEditable = path.some(el => el instanceof Element && el.matches(EDITABLE_SELECTOR));
                if (isEditable) {
                    ipcRenderer.sendSync('set-window-focusable', true);
                } else {
                    this._focusableTimer = setTimeout(() => {
                        const active = getDeepActiveElement();
                        if (!active || !(active instanceof Element) || !active.matches(EDITABLE_SELECTOR)) {
                            ipcRenderer.send('set-window-focusable', false);
                        }
                    }, 80);
                }
            };

            this._onGlobalFocusOut = () => {
                if (this._isLiveMode()) return;
                clearTimeout(this._focusableTimer);
                this._focusableTimer = setTimeout(() => {
                    const active = getDeepActiveElement();
                    if (!active || !(active instanceof Element) || !active.matches(EDITABLE_SELECTOR)) {
                        ipcRenderer.send('set-window-focusable', false);
                    }
                }, 80);
            };

            window.addEventListener('pointerdown', this._onGlobalPointerDown, true);
            window.addEventListener('focusout', this._onGlobalFocusOut, true);

            ipcRenderer.on('cloud-response', (_, response) => this.handleCloudResponse(response));
            ipcRenderer.on('cloud-billing-update', (_, billing) => {
                this._liveBilling = billing;
            });
            ipcRenderer.on('cloud-billing-warning', (_, warning) => {
                this._liveBillingWarning = warning;
            });
            ipcRenderer.on('new-response', (_, response) => this.addNewResponse(response));
            ipcRenderer.on('update-response', (_, response) => this.updateCurrentResponse(response));
            ipcRenderer.on('update-status', (_, status) => this.setStatus(status));
            ipcRenderer.on('click-through-toggled', (_, isEnabled) => {
                this._isClickThrough = isEnabled;
            });
            ipcRenderer.on('reconnect-failed', (_, data) => this.addNewResponse(data.message));
            ipcRenderer.on('whisper-downloading', (_, downloading) => {
                this._whisperDownloading = downloading;
            });
            ipcRenderer.on('local-ai-download-progress', (_, progress) => {
                this._localAiDownloadProgress = progress;
            });
            ipcRenderer.on('auto-update-state', (_, state) => {
                this._autoUpdateState = state || { status: 'idle', releaseName: null };
            });
            ipcRenderer
                .invoke('get-auto-update-state')
                .then(state => {
                    if (state && typeof state === 'object') this._autoUpdateState = state;
                })
                .catch(() => {});
        }
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        this._stopTimer();
        this._endHeaderDrag();
        clearTimeout(this._focusableTimer);
        if (this._onGlobalPointerDown) {
            window.removeEventListener('pointerdown', this._onGlobalPointerDown, true);
        }
        if (this._onGlobalFocusOut) {
            window.removeEventListener('focusout', this._onGlobalFocusOut, true);
        }
        if (window.require) {
            const { ipcRenderer } = window.require('electron');
            ipcRenderer.removeAllListeners('cloud-response');
            ipcRenderer.removeAllListeners('cloud-billing-update');
            ipcRenderer.removeAllListeners('cloud-billing-warning');
            ipcRenderer.removeAllListeners('new-response');
            ipcRenderer.removeAllListeners('update-response');
            ipcRenderer.removeAllListeners('update-status');
            ipcRenderer.removeAllListeners('click-through-toggled');
            ipcRenderer.removeAllListeners('reconnect-failed');
            ipcRenderer.removeAllListeners('whisper-downloading');
            ipcRenderer.removeAllListeners('local-ai-download-progress');
            ipcRenderer.removeAllListeners('auto-update-state');
        }
    }

    // ── Timer ──

    _startTimer() {
        this._stopTimer();
        if (this.startTime) {
            this._timerInterval = setInterval(() => this.requestUpdate(), 1000);
        }
    }

    _stopTimer() {
        if (this._timerInterval) {
            clearInterval(this._timerInterval);
            this._timerInterval = null;
        }
    }

    getElapsedTime() {
        if (!this.startTime) return '0:00';
        const elapsed = Math.floor((Date.now() - this.startTime) / 1000);
        const h = Math.floor(elapsed / 3600);
        const m = Math.floor((elapsed % 3600) / 60);
        const s = elapsed % 60;
        const pad = n => String(n).padStart(2, '0');
        if (h > 0) return `${h}:${pad(m)}:${pad(s)}`;
        return `${m}:${pad(s)}`;
    }

    // ── Status & Responses ──

    setStatus(text) {
        this.statusText = text;
        if (text.includes('Ready') || text.includes('Listening') || text.includes('Error') || text.includes('error')) {
            this._currentResponseIsComplete = true;
            this._awaitingNewResponse = false;
        }
    }

    handleCloudResponse({ id, text }) {
        this._cloudResponseIndexes ??= new Map();
        let index = this._cloudResponseIndexes.get(id);
        if (index === undefined) {
            index = this.responses.length;
            this._cloudResponseIndexes.set(id, index);
            this.addNewResponse(text);
        } else {
            const responses = [...this.responses];
            responses[index] = text;
            this.responses = responses;
        }
    }

    addNewResponse(response) {
        const wasOnLatest = this.currentResponseIndex === this.responses.length - 1;
        this.responses = [...this.responses, response];
        if (wasOnLatest || this.currentResponseIndex === -1) {
            this.currentResponseIndex = this.responses.length - 1;
        }
        this._awaitingNewResponse = false;
        this.requestUpdate();
    }

    updateCurrentResponse(response) {
        if (this.responses.length > 0) {
            this.responses = [...this.responses.slice(0, -1), response];
        } else {
            this.addNewResponse(response);
        }
        this.requestUpdate();
    }

    // ── Navigation ──

    navigate(view) {
        this.currentView = view;
        this.requestUpdate();
    }

    handleCloudSessionEnded({ message, code }) {
        this.sessionActive = false;
        this._stopTimer();
        this._liveBillingWarning = null;
        this._sessionEndedInfo = {
            message: message || 'Cloud session ended.',
            code: code || 'disconnected',
        };
        this.requestUpdate();
    }

    async handleClose() {
        if (this.currentView === 'assistant') {
            this.sessionActive = false;
            this._liveBilling = null;
            this._liveBillingWarning = null;
            this._sessionEndedInfo = null;
            this._voiceListening = true;
            this._awaitingNewResponse = false;
            this._stopTimer();
            this.currentView = 'main';
            this.requestUpdate();

            try {
                cheatingDaddy.stopCapture();
            } catch (_) {}

            if (window.require) {
                const { ipcRenderer } = window.require('electron');
                ipcRenderer.send('stop-free-typing');
                try {
                    await Promise.race([ipcRenderer.invoke('close-session'), new Promise(resolve => setTimeout(resolve, 1200))]);
                } catch (_) {}
            }
        } else {
            if (window.require) {
                const { ipcRenderer } = window.require('electron');
                ipcRenderer.send('stop-free-typing');
                try {
                    await Promise.race([ipcRenderer.invoke('quit-application'), new Promise(resolve => setTimeout(resolve, 1200))]);
                } catch (_) {}
            }
        }
    }

    async _installDownloadedUpdate() {
        if (window.require) {
            const { ipcRenderer } = window.require('electron');
            await ipcRenderer.invoke('install-downloaded-update');
        }
    }

    _startHeaderDrag(event) {
        const path = event.composedPath ? event.composedPath() : [event.target];
        const isInteractive = path.some(
            el =>
                el instanceof Element &&
                el.matches('button, input, textarea, select, option, a, .navigation-meta, .window-controls, .segments button')
        );
        if (event.button !== 0 || isInteractive) {
            this._headerDragged = false;
            return;
        }
        this._endHeaderDrag();
        this._headerDragged = false;
        this._headerDrag = { x: event.screenX, y: event.screenY, pointerId: event.pointerId };
        this._boundHeaderMove = e => this._moveHeaderDrag(e);
        this._boundHeaderEnd = e => this._endHeaderDrag(e);
        window.addEventListener('pointermove', this._boundHeaderMove, true);
        window.addEventListener('pointerup', this._boundHeaderEnd, true);
        window.addEventListener('pointercancel', this._boundHeaderEnd, true);
        window.addEventListener('blur', this._boundHeaderEnd, true);
        if (window.require) window.require('electron').ipcRenderer.send('window-drag-start');
    }

    _moveHeaderDrag(event) {
        if (!this._headerDrag) return;
        if ((event.buttons & 1) === 0) {
            this._endHeaderDrag();
            return;
        }
        if (Math.hypot(event.screenX - this._headerDrag.x, event.screenY - this._headerDrag.y) >= 4) this._headerDragged = true;
        if (this._headerDragged && window.require) window.require('electron').ipcRenderer.send('window-drag-move');
    }

    _endHeaderDrag(event) {
        if (!this._headerDrag) return;
        if (event && event.type && event.type !== 'blur' && event.pointerId !== this._headerDrag.pointerId) return;
        this._headerDrag = null;
        this._headerDragged = false;
        if (this._boundHeaderMove) {
            window.removeEventListener('pointermove', this._boundHeaderMove, true);
            this._boundHeaderMove = null;
        }
        if (this._boundHeaderEnd) {
            window.removeEventListener('pointerup', this._boundHeaderEnd, true);
            window.removeEventListener('pointercancel', this._boundHeaderEnd, true);
            window.removeEventListener('blur', this._boundHeaderEnd, true);
            this._boundHeaderEnd = null;
        }
        if (window.require) window.require('electron').ipcRenderer.send('window-drag-end');
    }

    async _handleMaximize() {
        if (window.require) await window.require('electron').ipcRenderer.invoke('window-maximize');
    }

    async _handleMinimize() {
        if (window.require) {
            const { ipcRenderer } = window.require('electron');
            await ipcRenderer.invoke('window-minimize');
        }
    }

    async handleHideToggle() {
        if (window.require) {
            const { ipcRenderer } = window.require('electron');
            await ipcRenderer.invoke('toggle-window-visibility');
        }
    }

    // ── Session start ──

    async ensureSessionContext() {
        if (this._contextResolve) return false;
        const prefs = await cheatingDaddy.storage.getPreferences();
        if (prefs.customPrompt?.trim()) return true;
        if (this._contextResolve) return false;
        this._contextDraft = '';
        this._contextError = '';
        const result = new Promise(resolve => {
            this._contextResolve = resolve;
        });
        await this.updateComplete;
        this.shadowRoot.querySelector('.context-dialog').showModal();
        return result;
    }

    closeContextDialog(accepted = false) {
        this.shadowRoot.querySelector('.context-dialog')?.close();
        const resolve = this._contextResolve;
        this._contextResolve = null;
        resolve?.(accepted);
    }

    async saveSessionContext(event) {
        event.preventDefault();
        const context = this._contextDraft?.trim();
        if (!context || this._contextSaving) return;
        this._contextSaving = true;
        this._contextError = '';
        try {
            await cheatingDaddy.storage.updatePreference('customPrompt', context);
            this.closeContextDialog(true);
        } catch {
            this._contextError = 'Could not save your context. Please try again.';
        } finally {
            this._contextSaving = false;
        }
    }

    renderContextDialog() {
        return html`<dialog
            class="context-dialog"
            aria-labelledby="context-title"
            aria-describedby="context-note"
            @cancel=${event => {
                event.preventDefault();
                if (!this._contextSaving) this.closeContextDialog();
            }}
        >
            <form @submit=${this.saveSessionContext}>
                <h2 id="context-title">Please fill in your resume and role details</h2>
                <textarea
                    aria-label="Resume and role details"
                    aria-describedby="context-note"
                    placeholder="Paste your resume and describe the role…"
                    required
                    autofocus
                    .value=${this._contextDraft || ''}
                    ?disabled=${this._contextSaving}
                    @input=${event => {
                        this._contextDraft = event.target.value;
                    }}
                ></textarea>
                <p id="context-note">This will give AI the context to answer during the meeting.</p>
                ${this._contextError ? html`<p class="context-error" role="alert">${this._contextError}</p>` : ''}
                <div class="context-actions">
                    <button class="context-cancel" type="button" ?disabled=${this._contextSaving} @click=${() => this.closeContextDialog()}>
                        Cancel
                    </button>
                    <button class="btn-primary" type="submit" ?disabled=${this._contextSaving || !this._contextDraft?.trim()}>
                        ${this._contextSaving ? 'Saving…' : 'Save and start session'}
                    </button>
                </div>
            </form>
        </dialog>`;
    }

    async _toggleVoiceListening() {
        const next = !this._voiceListening;
        this._voiceListening = next;
        await window.cheatingDaddy.setVoiceListening(next);
    }

    async handleCloudStart() {
        const permissions = this.renderRoot.querySelector('permission-gate');
        if (permissions) {
            await permissions.check();
            if (permissions.blocked) return;
        }
        // Cloud only: job description, resume, platform and answer style for this session. Local starts as before.
        const details = await this.shadowRoot.querySelector('start-session-dialog').open();
        if (!details) return;
        this._cloudResponseIndexes = new Map();
        this._liveBilling = null;
        this._liveBillingWarning = null;
        this._sessionEndedInfo = null;
        if (cheatingDaddy.dashboardUrl) this._dashboardUrl = cheatingDaddy.dashboardUrl;
        await cheatingDaddy.initializeCloud(this.selectedProfile, details);
        this.responses = [];
        this.currentResponseIndex = -1;
        this._voiceListening = true;
        await cheatingDaddy.startCloudCapture();
        this.startTime = Date.now();
        this.sessionActive = true;
        this.currentView = 'assistant';
        this._startTimer();
    }

    async handleStart() {
        const permissions = this.renderRoot.querySelector('permission-gate');
        if (permissions) {
            await permissions.check();
            if (permissions.blocked) return;
        }
        if (!(await this.ensureSessionContext())) return;
        const prefs = await cheatingDaddy.storage.getPreferences();
        const providerMode = prefs.providerMode === 'cloud' ? 'byok' : prefs.providerMode || 'byok';

        if (providerMode === 'cloud') {
            const creds = await cheatingDaddy.storage.getCredentials();
            if (!creds.cloudToken || creds.cloudToken.trim() === '') {
                const mainView = this.shadowRoot.querySelector('main-view');
                if (mainView && mainView.triggerApiKeyError) {
                    mainView.triggerApiKeyError();
                }
                return;
            }

            const success = await cheatingDaddy.initializeCloud(this.selectedProfile);
            if (!success) {
                const mainView = this.shadowRoot.querySelector('main-view');
                if (mainView && mainView.triggerApiKeyError) {
                    mainView.triggerApiKeyError();
                }
                return;
            }
        } else if (providerMode === 'local') {
            const success = await cheatingDaddy.initializeLocal(this.selectedProfile);
            if (!success) {
                const mainView = this.shadowRoot.querySelector('main-view');
                if (mainView && mainView.triggerApiKeyError) {
                    mainView.triggerApiKeyError();
                }
                return;
            }
        } else {
            const [apiKey, groqKey, altKey] = await Promise.all([
                cheatingDaddy.storage.getApiKey(),
                cheatingDaddy.storage.getGroqApiKey().catch(() => ''),
                cheatingDaddy.storage.getAltApiKey ? cheatingDaddy.storage.getAltApiKey().catch(() => '') : Promise.resolve(''),
            ]);
            if (!apiKey && !groqKey && !altKey) {
                const mainView = this.shadowRoot.querySelector('main-view');
                if (mainView && mainView.triggerApiKeyError) {
                    mainView.triggerApiKeyError();
                }
                return;
            }

            const success = await cheatingDaddy.initializeGemini(this.selectedProfile, this.selectedLanguage);
            if (!success) {
                const mainView = this.shadowRoot.querySelector('main-view');
                if (mainView && mainView.triggerApiKeyError) {
                    mainView.triggerApiKeyError();
                }
                return;
            }
        }

        this._voiceListening = true;
        cheatingDaddy.startCapture(this.selectedScreenshotInterval, this.selectedImageQuality);
        this.responses = [];
        this.currentResponseIndex = -1;
        this.startTime = Date.now();
        this.sessionActive = true;
        this.currentView = 'assistant';
        this._startTimer();
    }

    async handleCancelLocalDownload() {
        await cheatingDaddy.cancelLocalInitialization();
    }

    async handleAPIKeyHelp() {
        if (window.require) {
            const { ipcRenderer } = window.require('electron');
            await ipcRenderer.invoke('open-external', 'https://cheatingdaddy.com/help/api-key');
        }
    }

    async handleGroqAPIKeyHelp() {
        if (window.require) {
            const { ipcRenderer } = window.require('electron');
            await ipcRenderer.invoke('open-external', 'https://console.groq.com/keys');
        }
    }

    // ── Settings handlers ──

    async handleProfileChange(profile) {
        this.selectedProfile = profile;
        await cheatingDaddy.storage.updatePreference('selectedProfile', profile);
    }

    async handleLanguageChange(language) {
        this.selectedLanguage = language;
        await cheatingDaddy.storage.updatePreference('selectedLanguage', language);
    }

    async handleScreenshotIntervalChange(interval) {
        this.selectedScreenshotInterval = interval;
        await cheatingDaddy.storage.updatePreference('selectedScreenshotInterval', interval);
    }

    async handleImageQualityChange(quality) {
        this.selectedImageQuality = quality;
        await cheatingDaddy.storage.updatePreference('selectedImageQuality', quality);
    }

    async handleLayoutModeChange(layoutMode) {
        this.layoutMode = layoutMode;
        await cheatingDaddy.storage.updateConfig('layout', layoutMode);
        this.requestUpdate();
    }

    async handleExternalLinkClick(url) {
        if (window.require) {
            const { ipcRenderer } = window.require('electron');
            await ipcRenderer.invoke('open-external', url);
        }
    }

    async handleSendText(message) {
        this._awaitingNewResponse = true;
        this.setStatus('Generating response...');
        const result = await window.cheatingDaddy.sendTextMessage(message);
        if (!result.success) {
            this._awaitingNewResponse = false;
            this.setStatus('Error sending message: ' + result.error);
        }
    }

    handleResponseIndexChanged(e) {
        this.currentResponseIndex = e.detail.index;
        this.shouldAnimateResponse = false;
        this.requestUpdate();
    }

    handleOnboardingComplete() {
        this.currentView = 'main';
    }

    updated(changedProperties) {
        super.updated(changedProperties);

        if (changedProperties.has('currentView') && window.require) {
            const { ipcRenderer } = window.require('electron');
            ipcRenderer.send('view-changed', this.currentView);
        }
    }

    // ── Helpers ──

    _isLiveMode() {
        return this.currentView === 'assistant';
    }

    // ── Render ──

    renderCurrentView() {
        switch (this.currentView) {
            case 'onboarding':
                return html`
                    <onboarding-view .onComplete=${() => this.handleOnboardingComplete()} .onClose=${() => this.handleClose()}></onboarding-view>
                `;

            case 'main':
                return html`
                    <main-view
                        @home-mode-changed=${event => {
                            this._cloudHomeSelected = event.detail.cloud;
                        }}
                        .selectedProfile=${this.selectedProfile}
                        .onProfileChange=${p => this.handleProfileChange(p)}
                        .onCloudStart=${() => this.handleCloudStart()}
                        .onStart=${() => this.handleStart()}
                        .onExternalLink=${url => this.handleExternalLinkClick(url)}
                        .whisperDownloading=${this._whisperDownloading}
                        .downloadProgress=${this._localAiDownloadProgress}
                        .onCancelDownload=${() => this.handleCancelLocalDownload()}
                    ></main-view>
                `;

            case 'ai-customize':
                return html`
                    <ai-customize-view
                        .selectedProfile=${this.selectedProfile}
                        .onProfileChange=${p => this.handleProfileChange(p)}
                    ></ai-customize-view>
                `;

            case 'customize':
                return html`
                    <customize-view
                        .onLogin=${async () => {
                            this.currentView = 'main';
                            await this.updateComplete;
                            await this.shadowRoot.querySelector('main-view')?.openCloudLogin();
                        }}
                        .onExternalLink=${url => this.handleExternalLinkClick(url)}
                        .selectedProfile=${this.selectedProfile}
                        .selectedLanguage=${this.selectedLanguage}
                        .selectedScreenshotInterval=${this.selectedScreenshotInterval}
                        .selectedImageQuality=${this.selectedImageQuality}
                        .layoutMode=${this.layoutMode}
                        .onProfileChange=${p => this.handleProfileChange(p)}
                        .onLanguageChange=${l => this.handleLanguageChange(l)}
                        .onScreenshotIntervalChange=${i => this.handleScreenshotIntervalChange(i)}
                        .onImageQualityChange=${q => this.handleImageQualityChange(q)}
                        .onLayoutModeChange=${lm => this.handleLayoutModeChange(lm)}
                    ></customize-view>
                `;

            case 'feedback':
                return html`<feedback-view></feedback-view>`;

            case 'help':
                return html`<help-view .onExternalLinkClick=${url => this.handleExternalLinkClick(url)}></help-view>`;

            case 'history':
                return html`<history-view .onExternalLink=${url => this.handleExternalLinkClick(url)}></history-view>`;

            case 'assistant':
                return html`
                    <assistant-view
                        .responses=${this.responses}
                        .currentResponseIndex=${this.currentResponseIndex}
                        .selectedProfile=${this.selectedProfile}
                        .statusText=${this.statusText}
                        .isAwaitingResponse=${this._awaitingNewResponse}
                        .onSendText=${msg => this.handleSendText(msg)}
                        .shouldAnimateResponse=${this.shouldAnimateResponse}
                        @response-index-changed=${this.handleResponseIndexChanged}
                        @response-animation-complete=${() => {
                            this.shouldAnimateResponse = false;
                            this._currentResponseIsComplete = true;
                            this.requestUpdate();
                        }}
                    ></assistant-view>
                `;

            default:
                return html`<div>Unknown view: ${this.currentView}</div>`;
        }
    }

    renderTopNavigation() {
        const items = [
            {
                id: 'main',
                label: 'Home',
                icon: html`<svg width="16" height="16" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                    <path
                        d="M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40Zm0,160H40V56H216V200ZM80,84A12,12,0,1,1,68,72,12,12,0,0,1,80,84Zm40,0a12,12,0,1,1-12-12A12,12,0,0,1,120,84Z"
                    />
                </svg>`,
            },
            {
                id: 'ai-customize',
                label: 'AI Customization',
                icon: html`<svg width="16" height="16" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                    <path
                        d="M197.58,129.06,146,110l-19-51.62a15.92,15.92,0,0,0-29.88,0L78,110l-51.62,19a15.92,15.92,0,0,0,0,29.88L78,178l19,51.62a15.92,15.92,0,0,0,29.88,0L146,178l51.62-19a15.92,15.92,0,0,0,0-29.88ZM137,164.22a8,8,0,0,0-4.74,4.74L112,223.85,91.78,169A8,8,0,0,0,87,164.22L32.15,144,87,123.78A8,8,0,0,0,91.78,119L112,64.15,132.22,119a8,8,0,0,0,4.74,4.74L191.85,144ZM144,40a8,8,0,0,1,8-8h16V16a8,8,0,0,1,16,0V32h16a8,8,0,0,1,0,16H184V64a8,8,0,0,1-16,0V48H152A8,8,0,0,1,144,40ZM248,88a8,8,0,0,1-8,8h-8v8a8,8,0,0,1-16,0V96h-8a8,8,0,0,1,0-16h8V72a8,8,0,0,1,16,0v8h8A8,8,0,0,1,248,88Z"
                    />
                </svg>`,
            },
            {
                id: 'history',
                label: 'History',
                icon: html`<svg width="16" height="16" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                    <path
                        d="M208,32H184V24a8,8,0,0,0-16,0v8H88V24a8,8,0,0,0-16,0v8H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM72,48v8a8,8,0,0,0,16,0V48h80v8a8,8,0,0,0,16,0V48h24V80H48V48ZM208,208H48V96H208V208Z"
                    />
                </svg>`,
            },
            {
                id: 'customize',
                label: 'Settings',
                icon: html`<svg width="16" height="16" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                    <path
                        d="M40,88H73a32,32,0,0,0,62,0h81a8,8,0,0,0,0-16H135a32,32,0,0,0-62,0H40a8,8,0,0,0,0,16Zm64-24A16,16,0,1,1,88,80,16,16,0,0,1,104,64ZM216,168H199a32,32,0,0,0-62,0H40a8,8,0,0,0,0,16h97a32,32,0,0,0,62,0h17a8,8,0,0,0,0-16Zm-48,24a16,16,0,1,1,16-16A16,16,0,0,1,168,192Z"
                    />
                </svg>`,
            },
            {
                id: 'feedback',
                label: 'Feedback',
                icon: html`<svg width="16" height="16" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                    <path
                        d="M224,48H32a8,8,0,0,0-8,8V192a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A8,8,0,0,0,224,48Zm-96,85.15L52.57,64H203.43ZM98.71,128,40,181.81V74.19Zm11.84,10.85,12,11.05a8,8,0,0,0,10.82,0l12-11.05,58,53.15H52.57ZM157.29,128,216,74.18V181.82Z"
                    />
                </svg>`,
            },
            {
                id: 'help',
                label: 'Help',
                icon: html`<svg width="16" height="16" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                    <path
                        d="M140,180a12,12,0,1,1-12-12A12,12,0,0,1,140,180ZM128,72c-22.06,0-40,16.15-40,36v4a8,8,0,0,0,16,0v-4c0-11,10.77-20,24-20s24,9,24,20-10.77,20-24,20a8,8,0,0,0-8,8v8a8,8,0,0,0,16,0v-.72c18.24-3.35,32-17.9,32-35.28C168,88.15,150.06,72,128,72Zm104,56A104,104,0,1,1,128,24,104.11,104.11,0,0,1,232,128Zm-16,0a88,88,0,1,0-88,88A88.1,88.1,0,0,0,216,128Z"
                    />
                </svg>`,
            },
        ];

        return html`
            <header class="top-navigation" @pointerdown=${this._startHeaderDrag}>
                <nav class="navigation-scroll" aria-label="Main navigation">
                    <div class="segments" role="group" aria-label="Choose page">
                        ${items.map(
                            item => html`
                                <button
                                    class="brand-segment"
                                    aria-pressed=${this.currentView === item.id}
                                    @click=${event => {
                                        if (event.detail === 0 || !this._headerDragged) this.navigate(item.id);
                                    }}
                                    aria-current=${this.currentView === item.id ? 'page' : 'false'}
                                >
                                    ${item.label}
                                </button>
                            `
                        )}
                    </div>
                </nav>
                <div class="window-controls">
                    ${this._isClickThrough ? html`<span class="click-through-badge">[Click-through · Ctrl+M]</span>` : ''}
                    ${this._renderAutoUpdateControl()}
                    <button class="icon-button window-close" @click=${() => this.handleClose()} aria-label="Close">
                        <svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                            <path
                                d="M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z"
                            />
                        </svg>
                    </button>
                </div>
                <div class="navigation-meta"></div>
            </header>
        `;
    }

    _renderAutoUpdateControl() {
        const status = this._autoUpdateState?.status;
        if (status === 'downloading') {
            return html`
                <div class="update-status-wrap" tabindex="0" role="status" aria-label="Downloading update">
                    <span class="update-loader-btn" aria-hidden="true">
                        <span class="update-spinner"></span>
                    </span>
                </div>
            `;
        }
        if (status === 'ready') {
            const versionLabel = this._autoUpdateState?.releaseName ? ` (${this._autoUpdateState.releaseName})` : '';
            const label = `Update ready${versionLabel} — click to restart`;
            return html`
                <div class="update-status-wrap">
                    <button type="button" class="update-restart-btn" @click=${() => this._installDownloadedUpdate()} aria-label=${label}>
                        <svg width="15" height="15" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                            <path
                                d="M240,56v48a8,8,0,0,1-8,8H184a8,8,0,0,1,0-16H211.4L184.81,71.64l-.25-.24a80,80,0,1,0-1.67,114.78,8,8,0,0,1,11,11.63A95.44,95.44,0,0,1,128,224h-1.32A96,96,0,1,1,195.75,60L224,85.8V56a8,8,0,1,1,16,0Z"
                            />
                        </svg>
                        <span class="update-restart-label">Restart to update</span>
                    </button>
                </div>
            `;
        }
        return '';
    }

    renderLiveBar() {
        if (!this._isLiveMode()) return '';

        return html`
            <div class="live-bar" @pointerdown=${this._startHeaderDrag}>
                <div class="live-bar-left" style="gap: 10px; min-width: 0;">
                    <button class="live-bar-back" @click=${() => this.handleClose()} aria-label="End session">
                        <svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                            <path
                                d="M224,128a8,8,0,0,1-8,8H59.31l58.35,58.34a8,8,0,0,1-11.32,11.32l-72-72a8,8,0,0,1,0-11.32l72-72a8,8,0,0,1,11.32,11.32L59.31,120H216A8,8,0,0,1,224,128Z"
                            />
                        </svg>
                    </button>
                    ${this.statusText ? html`<span class="live-bar-text" style="overflow:hidden;text-overflow:ellipsis;max-width:220px;">${this.statusText}</span>` : ''}
                </div>
                <div class="live-bar-right">
                    ${
                        this._liveBilling?.mode === 'trial' && Number.isFinite(this._liveBilling.minutesRemaining)
                            ? html`<span class="live-billing-pill ${this._liveBillingWarning ? 'warning' : ''}"
                                  >${this._liveBilling.minutesRemaining}m left</span
                              >`
                            : this._liveBillingWarning && Number.isFinite(this._liveBillingWarning.minutesRemaining)
                              ? html`<span class="live-billing-pill warning">${formatMinutes(this._liveBillingWarning.minutesRemaining)} left</span>`
                              : ''
                    }
                    <span class="live-bar-text">${this.getElapsedTime()}</span>
                    ${this._isClickThrough ? html`<span class="click-through-badge">[Click-through · Ctrl+M]</span>` : ''}
                    <button
                        class="voice-toggle-btn ${this._voiceListening ? 'active' : 'muted'}"
                        type="button"
                        aria-pressed=${this._voiceListening ? 'true' : 'false'}
                        aria-label=${this._voiceListening ? 'Voice listening & reply ON' : 'Voice listening & reply OFF'}
                        @click=${() => this._toggleVoiceListening()}
                    >
                        ${
                            this._voiceListening
                                ? html`<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                                      <path
                                          d="M128,176a48.05,48.05,0,0,0,48-48V64a48,48,0,0,0-96,0v64A48.05,48.05,0,0,0,128,176ZM96,64a32,32,0,0,1,64,0v64a32,32,0,0,1-64,0Zm40,143.6V232a8,8,0,0,1-16,0V207.6A80.11,80.11,0,0,1,48,128a8,8,0,0,1,16,0,64,64,0,0,0,128,0,8,8,0,0,1,16,0A80.11,80.11,0,0,1,136,207.6Z"
                                      />
                                  </svg>`
                                : html`<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                                      <path
                                          d="M213.92,210.62l-160-176A8,8,0,1,0,42.08,45.38L80,87.09V128a48,48,0,0,0,73.17,40.82l11.61,12.77A64.08,64.08,0,0,1,64,128a8,8,0,0,0-16,0,80.11,80.11,0,0,0,72,79.6V232a8,8,0,0,0,16,0V207.6a79.56,79.56,0,0,0,39.77-14l26.31,28.94a8,8,0,0,0,11.84-10.76ZM128,160a32,32,0,0,1-32-32V104.69l45.28,49.81A31.78,31.78,0,0,1,128,160Zm-28.48-96a32,32,0,0,1,60.48,0v52.34a8,8,0,0,0,16,0V64a48,48,0,0,0-90.89-21.74,8,8,0,0,0,14.41,7.06ZM192,128a63.57,63.57,0,0,1-4.88,24.51,8,8,0,1,0,14.77,6.14A79.48,79.48,0,0,0,208,128a8,8,0,0,0-16,0Z"
                                      />
                                  </svg>`
                        }
                        <span>${this._voiceListening ? 'Listen: ON' : 'Listen: OFF'}</span>
                    </button>
                    <button
                        class="live-bar-back"
                        aria-label="Shortcuts"
                        aria-haspopup="dialog"
                        @pointerdown=${() => window.require('electron').ipcRenderer.send('live-settings-button-down', 'help')}
                        @click=${() => window.require('electron').ipcRenderer.invoke('live-settings-toggle', 'help')}
                    >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
                            <circle cx="12" cy="12" r="8.5" />
                            <path d="M9.6 9.6a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.6" />
                            <circle cx="12" cy="16.9" r="0.4" fill="currentColor" />
                        </svg>
                    </button>
                    <button
                        class="live-bar-back"
                        aria-label="Live settings"
                        aria-haspopup="dialog"
                        @pointerdown=${() => window.require('electron').ipcRenderer.send('live-settings-button-down', 'settings')}
                        @click=${() => window.require('electron').ipcRenderer.invoke('live-settings-toggle', 'settings')}
                    >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
                            <path d="M4 7h6m4 0h6M4 17h10m4 0h2" />
                            <circle cx="12" cy="7" r="2" />
                            <circle cx="16" cy="17" r="2" />
                        </svg>
                    </button>
                    <button class="hide-button" @click=${() => this.handleHideToggle()}>Hide</button>
                </div>
            </div>
        `;
    }

    _renderLiveBanner() {
        if (this._sessionEndedInfo) {
            const showUpgrade = isBillingErrorCode(this._sessionEndedInfo.code);
            return html`
                <div class="live-banner ended" role="alert">
                    <span>${this._sessionEndedInfo.message}</span>
                    <div class="live-banner-actions">
                        ${
                            showUpgrade
                                ? html`<button type="button" @click=${() => this.handleExternalLinkClick(this._dashboardUrl)}>Manage plan</button>`
                                : ''
                        }
                        <button type="button" @click=${() => this.handleClose()}>Back</button>
                    </div>
                </div>
            `;
        }
        if (this._liveBillingWarning) {
            const rem = this._liveBillingWarning.minutesRemaining;
            const text =
                this._liveBilling?.mode === 'trial'
                    ? `Free session ending soon (${rem <= 1 ? '< 1 min' : `${rem} min`} left).`
                    : `Low Cloud balance: ${formatMinutes(rem)} remaining.`;
            return html`
                <div class="live-banner warning" role="status">
                    <span>${text}</span>
                    <button type="button" @click=${() => this.handleExternalLinkClick(this._dashboardUrl)}>Dashboard</button>
                </div>
            `;
        }
        return '';
    }

    render() {
        // Onboarding is fullscreen
        if (this.currentView === 'onboarding') {
            return html` <div class="fullscreen">${this.renderCurrentView()}</div> `;
        }

        const isLive = this._isLiveMode();

        return html`
            <div class="app-shell ${isLive ? 'live' : this.currentView === 'main' && this._cloudHomeSelected ? 'cloud-home' : ''}">
                ${isLive ? '' : this.renderTopNavigation()}
                <div class="content">
                    ${isLive ? this.renderLiveBar() : ''} ${isLive ? this._renderLiveBanner() : ''}
                    <div class="content-inner ${isLive ? 'live' : ''}">${this.renderCurrentView()}</div>
                </div>
            </div>
            ${this.renderContextDialog()}
            <start-session-dialog .onExternalLink=${url => this.handleExternalLinkClick(url)}></start-session-dialog>
            ${this._storageLoaded && this.currentView === 'main' ? html`<permission-gate></permission-gate>` : ''}
        `;
    }
}

customElements.define('cheating-daddy-app', CheatingDaddyApp);
