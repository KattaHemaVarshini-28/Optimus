import { html, css, LitElement } from '../../assets/lit-core-2.7.4.min.js';
import { DEFAULT_DASHBOARD_URL, formatCooldownClock, getPlanPresentation, isBillingErrorCode } from '../billingUtils.js';

const LOCAL_LLM_PRESETS = [
    { value: 'unsloth/Qwen3.5-0.8B-GGUF:Q4_K_M', label: 'Qwen 3.5 0.8B Q4 — 0.74 GB · Fastest' },
    { value: 'unsloth/Qwen3.5-0.8B-GGUF:Q8_0', label: 'Qwen 3.5 0.8B Q8 — 1.02 GB' },
    { value: 'unsloth/Qwen3.5-2B-GGUF:Q4_K_M', label: 'Qwen 3.5 2B Q4 — 1.95 GB' },
    { value: 'unsloth/Qwen3.5-2B-GGUF:Q8_0', label: 'Qwen 3.5 2B Q8 — 2.68 GB' },
    { value: 'unsloth/Qwen3.5-4B-GGUF:Q4_K_M', label: 'Qwen 3.5 4B Q4 — 3.42 GB · Recommended' },
    { value: 'unsloth/Qwen3.5-4B-GGUF:Q8_0', label: 'Qwen 3.5 4B Q8 — 5.16 GB' },
    { value: 'unsloth/Qwen3.5-9B-GGUF:Q4_K_M', label: 'Qwen 3.5 9B Q4 — 6.60 GB' },
    { value: 'unsloth/Qwen3.5-9B-GGUF:Q8_0', label: 'Qwen 3.5 9B Q8 — 10.45 GB' },
    { value: 'unsloth/Qwen3.5-27B-GGUF:Q4_K_M', label: 'Qwen 3.5 27B Q4 — 17.67 GB' },
    { value: 'unsloth/Qwen3.5-35B-A3B-GGUF:Q4_K_M', label: 'Qwen 3.5 35B-A3B Q4 — 22.92 GB · Largest' },
];

// The server-pushed promo card slides in once per launch; later visits to home show it in place.
const PROMO_DELAY_MS = 3000;
let promoAnimated = false;

export class MainView extends LitElement {
    static styles = css`
        /* Tilted and tucked under the bottom of the window: its lower edge is never visible.
           At -7deg the lower-left of the image is cut by up to ~36px, so promo images keep their bottom quarter free of text. */
        .promo-card {
            position: fixed;
            right: 28px;
            bottom: -22px;
            z-index: 30;
            width: 240px;
            height: 180px;
            padding: 0;
            border: 0;
            border-radius: 14px;
            overflow: hidden;
            background: #101014;
            cursor: pointer;
            transform: rotate(-7deg);
            box-shadow:
                0 0 0 1px rgba(255, 255, 255, 0.08),
                0 2px 4px rgba(10, 12, 30, 0.12),
                0 22px 44px -10px rgba(10, 12, 40, 0.55);
            transition:
                transform 220ms cubic-bezier(0.2, 0.9, 0.3, 1),
                box-shadow 220ms ease;
        }
        .promo-card:hover {
            transform: translateY(-4px) rotate(-6deg);
            box-shadow:
                0 0 0 1px rgba(255, 255, 255, 0.1),
                0 4px 8px rgba(10, 12, 30, 0.14),
                0 30px 56px -12px rgba(10, 12, 40, 0.6);
        }
        .promo-card:focus-visible {
            outline: 2px solid var(--accent, #1648e5);
            outline-offset: 4px;
        }
        .promo-card :is(img, video) {
            display: block;
            width: 100%;
            height: 100%;
            object-fit: cover;
            pointer-events: none;
            user-select: none;
        }
        .promo-card.enter {
            animation: promo-in 750ms cubic-bezier(0.2, 0.9, 0.25, 1.12) both;
        }
        @keyframes promo-in {
            from {
                opacity: 0;
                transform: translate(30px, 115%) rotate(3deg);
            }
            to {
                opacity: 1;
                transform: rotate(-7deg);
            }
        }
        @media (prefers-reduced-motion: reduce) {
            .promo-card.enter {
                animation: promo-fade 300ms ease both;
            }
            @keyframes promo-fade {
                from {
                    opacity: 0;
                }
            }
        }
        /* Too small to fit the card beside the home controls. */
        @media (max-width: 719px), (max-height: 459px) {
            .promo-card {
                display: none;
            }
        }

        :host {
            display: flex;
            flex-direction: column;
            width: 100%;
            height: 100%;
            overflow: auto;
            color: var(--neutral-171717, #171717);
            font-family: var(--font);
        }
        *,
        *::before,
        *::after {
            box-sizing: border-box;
        }
        button,
        input,
        select {
            font-family: inherit;
        }
        button,
        summary,
        select {
            cursor: pointer;
        }
        button:disabled {
            cursor: default;
            opacity: 0.5;
        }
        button:focus-visible,
        summary:focus-visible {
            outline: 2px solid var(--accent);
            outline-offset: 3px;
        }
        .form-wrapper {
            width: min(560px, 100%);
            flex-shrink: 0;
            margin: auto;
            padding: 40px 32px;
        }
        .cloud-screen {
            min-height: 100%;
            flex-shrink: 0;
            display: grid;
            grid-template-rows: 1fr auto 1fr;
        }
        .cloud-screen .form-wrapper {
            grid-row: 2;
        }
        .cloud-screen .page-subtitle,
        .cloud-screen .cloud-back {
            color: var(--neutral-25243a, #25243a);
        }
        .cloud-footer {
            grid-row: 3;
            align-self: end;
            text-align: center;
            padding: 16px 24px 24px;
        }
        .cloud-back {
            background: none;
            border: none;
            box-shadow: none;
            padding: 8px 12px;
            color: var(--neutral-666666, #666666);
            font-size: 13px;
        }
        .cloud-back:hover {
            color: var(--accent);
        }
        .title-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 20px;
        }
        .page-title {
            font-family: var(--font-heading);
            font-size: 32px;
            font-weight: 400;
            line-height: 1.2;
            letter-spacing: -0.04em;
        }
        .mode-suffix {
            display: block;
            color: var(--neutral-666666, #666666);
            font-size: 22px;
            margin-top: 8px;
        }
        .page-subtitle {
            font-size: 13px;
            line-height: 1.6;
            color: var(--neutral-666666, #666666);
            margin: 12px 0 28px;
        }
        .config-section {
            min-width: 0;
            border: 1px solid var(--neutral-e2e2e8, #e2e2e8);
            border-radius: 18px;
            overflow: hidden;
            background: var(--bg-surface-translucent, var(--neutral-ffffff, #ffffff));
            margin-bottom: 20px;
        }
        .config-summary {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 20px;
            padding: 18px 24px;
            background: transparent;
            box-shadow: inset 0 1px rgba(255, 255, 255, 0.08);
            list-style: none;
        }
        .config-summary::-webkit-details-marker {
            display: none;
        }
        .config-section[open] > .config-summary {
            border-bottom: 1px solid var(--neutral-e8e8ed, #e8e8ed);
        }
        .config-summary-text,
        .config-checkbox-text {
            display: flex;
            flex-direction: column;
            gap: 5px;
        }
        .config-summary-title {
            font-size: 14px;
            font-weight: 500;
        }
        .config-summary-description {
            font-size: 12px;
            color: var(--neutral-666666, #666666);
            line-height: 1.5;
        }
        .config-chevron {
            width: 18px;
            height: 18px;
            flex-shrink: 0;
            color: var(--neutral-666666, #666666);
        }
        .config-section[open] .config-chevron {
            transform: rotate(180deg);
        }
        .config-content {
            padding: 24px;
            display: flex;
            flex-direction: column;
            gap: 20px;
        }
        .form-group {
            display: flex;
            flex-direction: column;
            gap: 7px;
            min-width: 0;
        }
        .form-label {
            font-size: 13px;
        }
        input:not([type='checkbox']),
        select {
            width: 100%;
            min-width: 0;
            border: 1px solid var(--neutral-cacad3, #cacad3);
            border-radius: 9px;
            padding: 10px 12px;
            font-size: 13px;
            background: linear-gradient(var(--neutral-ededf1, #ededf1), var(--neutral-fafafb, #fafafb) 45%);
            box-shadow:
                inset 0 2px 4px #1717170e,
                0 1px #fff;
            color: var(--neutral-171717, #171717);
        }
        input:focus,
        select:focus {
            outline: 0;
            border-color: var(--accent);
            box-shadow:
                inset 0 2px 4px #1717170e,
                0 0 0 3px rgba(22, 72, 229, 0.14);
        }
        :host-context([data-theme='dark']) input:focus,
        :host-context([data-theme='dark']) select:focus {
            box-shadow:
                inset 0 2px 4px #00000040,
                0 0 0 3px rgba(228, 255, 0, 0.16);
        }
        input.error {
            border-color: #b42318;
        }
        .form-hint,
        .config-note {
            font-size: 12px;
            color: var(--neutral-666666, #666666);
            line-height: 1.5;
        }
        .link {
            color: var(--accent);
            background: none;
            border: 0;
            padding: 0;
            font: inherit;
            text-decoration: underline;
            text-underline-offset: 3px;
        }
        .config-checkbox {
            display: flex;
            gap: 12px;
            align-items: flex-start;
            cursor: pointer;
        }
        input[type='checkbox'] {
            width: 18px;
            height: 18px;
            accent-color: var(--accent);
            flex-shrink: 0;
        }
        .whisper-label-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
        }
        .whisper-spinner {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: var(--accent);
        }
        .start-button,
        .mode-link,
        .help-cloud-btn,
        .download-cancel {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 20px;
            border-radius: 999px;
            padding: 11px 18px;
            font-size: 13px;
            font-weight: 600;
            --top: var(--neutral-ffffff, #ffffff);
            --mid: var(--neutral-f4f4f4, #f4f4f4);
            --bottom: var(--neutral-dedede, #dedede);
            background: linear-gradient(180deg, var(--top) 0%, var(--mid) 48%, var(--bottom) 51%, var(--mid) 100%);
            border: 1px solid var(--neutral-c6c6c6, #c6c6c6);
            box-shadow:
                inset 0 1px 0 #ffffffc9,
                inset 0 -1px 1px #00000012,
                0 2px 2px #00000012,
                0 5px 10px -5px #00000030;
            text-shadow: 0 1px 0 #ffffffb3;
            transition: filter 0.15s;
            color: var(--neutral-171717, #171717);
        }
        .help-cloud-btn {
            color: #ffffff;
            border: 1px solid #0c2c99;
            font-weight: 700;
            text-shadow: 0 -1px 1px rgba(6, 21, 88, 0.45);
            background: linear-gradient(180deg, #3569f7 0%, #1648e5 54%, #0d32ad 100%);
            box-shadow:
                inset 0 1px 0 rgba(255, 255, 255, 0.42),
                0 6px 20px -4px rgba(22, 72, 229, 0.52);
        }
        :host-context([data-theme='dark']) .help-cloud-btn {
            color: #03050a;
            border: 0;
            text-shadow: none;
            background: linear-gradient(180deg, #f7ff5c 0%, #e4ff00 54%, #c4dc00 100%);
            box-shadow:
                inset 0 1px 0 rgba(255, 255, 255, 0.7),
                0 0 24px -6px rgba(228, 255, 0, 0.65);
        }
        .mode-link:hover,
        .help-cloud-btn:hover,
        .download-cancel:hover {
            filter: brightness(1.035);
        }
        .mode-link:active,
        .help-cloud-btn:active,
        .download-cancel:active {
            filter: brightness(0.97);
        }
        .start-button {
            width: 100%;
            position: relative;
            overflow: hidden;
            margin-top: 4px;
            min-height: 44px;
            border-radius: 999px;
            padding: 10px 18px;
            font-size: 14px;
            font-weight: 700;
            letter-spacing: -0.015em;
            line-height: 1;
            color: #ffffff;
            text-shadow: 0 -1px 1px rgba(6, 21, 88, 0.45);
            background: linear-gradient(180deg, #3569f7 0%, #1648e5 54%, #0d32ad 100%);
            border: 1px solid #0c2c99;
            box-shadow:
                inset 0 1px 0 rgba(255, 255, 255, 0.42),
                0 8px 24px -6px rgba(22, 72, 229, 0.58);
            transition:
                filter 140ms ease,
                box-shadow 140ms ease;
        }
        .start-button:hover:not(:disabled) {
            filter: brightness(1.06);
            box-shadow:
                inset 0 1px 0 rgba(255, 255, 255, 0.55),
                0 10px 28px -4px rgba(22, 72, 229, 0.72);
        }
        .start-button:active:not(:disabled) {
            filter: brightness(0.94);
        }
        :host-context([data-theme='dark']) .start-button {
            color: #03050a;
            text-shadow: none;
            background: linear-gradient(180deg, #f7ff5c 0%, #e4ff00 54%, #c4dc00 100%);
            border: 0;
            box-shadow:
                inset 0 1px 0 rgba(255, 255, 255, 0.7),
                0 0 24px -6px rgba(228, 255, 0, 0.7);
        }
        :host-context([data-theme='dark']) .start-button:hover:not(:disabled) {
            filter: brightness(1.06);
            box-shadow:
                inset 0 1px 0 rgba(255, 255, 255, 0.85),
                0 0 32px -2px rgba(235, 255, 40, 0.9);
        }
        :host-context([data-theme='dark']) .start-button:active:not(:disabled) {
            filter: brightness(0.94);
        }
        .btn-label {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 20px;
            position: relative;
        }
        .shortcut-hint {
            display: flex;
            gap: 4px;
            opacity: 0.8;
        }
        .download-progress-fill {
            position: absolute;
            inset: 0 auto 0 0;
            background: #ffffff30;
        }
        .download-progress-fill.indeterminate {
            width: 100%;
        }
        .download-controls {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            margin-top: 16px;
            font-size: 12px;
            color: var(--neutral-666666, #666666);
        }
        .download-cancel {
            font-size: 12px;
            padding: 7px 12px;
        }
        .divider {
            display: flex;
            align-items: center;
            gap: 16px;
            margin: 24px 0;
        }
        .divider-line {
            height: 1px;
            background: var(--neutral-e8e8e8, #e8e8e8);
            flex: 1;
        }
        .divider-text {
            font-size: 12px;
            color: var(--neutral-666666, #666666);
        }
        .mode-links {
            display: flex;
            justify-content: center;
        }
        .help-btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            width: 38px;
            height: 38px;
            border-radius: 50%;
            border: 1px solid var(--neutral-cfcfd7, #cfcfd7);
            background: linear-gradient(var(--neutral-ffffff, #ffffff), var(--neutral-eeeef2, #eeeef2));
            box-shadow:
                inset 0 1px #fff,
                0 2px 3px #1717170c;
            color: var(--neutral-333333, #333333);
        }
        .help-btn:hover {
            filter: brightness(0.97);
        }
        .help-btn svg {
            width: 18px;
            height: 18px;
        }
        .help-dialog,
        .local-switch-dialog,
        .auth-dialog {
            border: 1px solid var(--neutral-d7d5e4, #d7d5e4);
            border-radius: 18px;
            padding: 28px;
            width: min(440px, calc(100% - 32px));
            max-height: calc(100% - 32px);
            overflow: auto;
            color: var(--neutral-171717, #171717);
            box-shadow: 0 20px 60px #0003;
            background: linear-gradient(var(--neutral-ffffff, #ffffff), var(--neutral-fafafa, #fafafa));
            font-family: var(--font);
        }
        .local-switch-dialog::backdrop,
        .help-dialog::backdrop,
        .auth-dialog::backdrop {
            background: #17172566;
        }
        .local-switch-dialog {
            width: min(520px, calc(100% - 32px));
        }
        .local-switch-copy {
            margin: 20px 0 24px;
            color: var(--neutral-666666, #666666);
            font-size: 14px;
            line-height: 1.6;
        }
        .local-switch-actions {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 16px;
            flex-wrap: wrap;
        }
        .local-switch-actions button.local-switch-secondary {
            background: none;
            border: 0;
            box-shadow: none;
            text-shadow: none;
            padding: 6px 0;
            color: var(--neutral-666666, #666666);
            font-size: 13px;
            line-height: 1.6;
        }
        .help-dialog-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 20px;
        }
        .help-dialog-title {
            font-size: 22px;
            font-weight: 500;
        }
        .auth-form {
            display: flex;
            flex-direction: column;
            gap: 18px;
            margin-top: 20px;
        }
        .auth-form label {
            display: flex;
            flex-direction: column;
            gap: 7px;
            font-size: 13px;
        }
        .auth-form input {
            width: 100%;
            min-width: 0;
            border: 1px solid var(--neutral-cacad3, #cacad3);
            border-radius: 9px;
            padding: 10px 12px;
            font-size: 13px;
            background: linear-gradient(var(--neutral-ededf1, #ededf1), var(--neutral-fafafb, #fafafb) 45%);
            box-shadow:
                inset 0 2px 4px #1717170e,
                0 1px #fff;
            color: var(--neutral-171717, #171717);
            font-family: inherit;
        }
        .auth-form input[aria-invalid='true'] {
            border-color: #b42318;
        }
        .auth-copy,
        .auth-error {
            margin: 0;
            font-size: 13px;
            line-height: 1.6;
            overflow-wrap: anywhere;
        }
        .auth-copy {
            color: var(--neutral-666666, #666666);
        }
        .auth-error {
            color: #b42318;
        }
        .auth-links {
            display: flex;
            justify-content: space-between;
            gap: 12px;
        }
        .auth-text-button {
            padding: 0;
            border: 0;
            background: none;
            box-shadow: none;
            color: var(--accent);
            font-size: 12px;
        }
        .cloud-auth-error {
            margin-top: 16px;
        }
        .help-content {
            display: flex;
            flex-direction: column;
            gap: 20px;
            margin-top: 24px;
        }
        .help-section-title {
            font-size: 14px;
            font-weight: 500;
            margin-bottom: 7px;
        }
        .help-section-text,
        .help-model {
            font-size: 14px;
            color: var(--neutral-666666, #666666);
            line-height: 1.6;
        }
        .help-model {
            display: flex;
            flex-direction: column;
            gap: 4px;
        }
        .help-model-name {
            color: var(--neutral-171717, #171717);
        }
        .help-divider {
            border: 0;
            border-top: 1px solid var(--neutral-e8e8e8, #e8e8e8);
            margin: 0;
            width: 100%;
        }
        .help-cloud-btn {
            align-self: flex-end;
        }
        @media (max-width: 640px) {
            .form-wrapper {
                padding: 24px 20px;
            }
            .config-content {
                padding: 20px;
            }
            .config-summary {
                padding: 16px 20px;
            }
        }
        @media (prefers-reduced-motion: reduce) {
            * {
                transition: none !important;
            }
        }
    `;

    static properties = {
        onCloudStart: { type: Function },
        _cloudStarting: { state: true },
        onStart: { type: Function },
        onExternalLink: { type: Function },
        selectedProfile: { type: String },
        onProfileChange: { type: Function },
        isInitializing: { type: Boolean },
        whisperDownloading: { type: Boolean },
        downloadProgress: { type: Object },
        onCancelDownload: { type: Function },
        // Internal state
        _mode: { state: true },
        _showCloud: { state: true },
        _cloudUser: { state: true },
        _promo: { state: true },
        _promoAnimate: { state: true },
        _cloudBilling: { state: true },
        _dashboardUrl: { state: true },
        _cooldownNow: { state: true },
        _cloudAuthErrorCode: { state: true },
        _authLoading: { state: true },
        _showLogin: { state: true },
        _authStep: { state: true },
        _authEmail: { state: true },
        _authCode: { state: true },
        _authBusy: { state: true },
        _authError: { state: true },
        _cloudAuthError: { state: true },
        _resendSeconds: { state: true },
        _token: { state: true },
        _geminiKey: { state: true },
        _groqKey: { state: true },
        _altKey: { state: true },
        _screenProvider: { state: true },
        _altProviderPreset: { state: true },
        _altBaseUrl: { state: true },
        _altModel: { state: true },
        _openaiKey: { state: true },
        _geminiLiveModel: { state: true },
        _groqModel: { state: true },
        _groqImageModel: { state: true },
        _disableGroqThinking: { state: true },
        _tokenError: { state: true },
        _keyError: { state: true },
        // Local AI state
        _localLlmModel: { state: true },
        _useCustomLocalLlmModel: { state: true },
        _whisperModel: { state: true },
        _showLocalHelp: { state: true },
    };

    constructor() {
        super();
        this.onStart = () => {};
        this.onExternalLink = () => {};
        this.selectedProfile = 'interview';
        this.onProfileChange = () => {};
        this.isInitializing = false;
        this.whisperDownloading = false;
        this.downloadProgress = { active: false, label: '', percentage: null };
        this.onCancelDownload = () => {};

        this._mode = 'byok';
        this._showCloud = false;
        this._cloudUser = null;
        this._cloudBilling = null;
        this._dashboardUrl = DEFAULT_DASHBOARD_URL;
        this._cooldownNow = Date.now();
        this._cooldownTimer = null;
        this._cloudAuthErrorCode = '';
        this._authLoading = true;
        this._showLogin = false;
        this._authStep = 'email';
        this._authEmail = '';
        this._authCode = '';
        this._authBusy = false;
        this._authError = '';
        this._cloudAuthError = '';
        this._resendSeconds = 0;
        this._resendUntil = 0;
        this._resendTimer = null;
        this._token = '';
        this._geminiKey = '';
        this._groqKey = '';
        this._altKey = '';
        this._screenProvider = 'auto';
        this._altProviderPreset = 'openrouter';
        this._altBaseUrl = 'https://openrouter.ai/api/v1';
        this._altModel = 'openrouter/free';
        this._openaiKey = '';
        this._geminiLiveModel = 'gemini-3.1-flash-live-preview';
        this._groqModel = 'qwen/qwen3.8-27b';
        this._groqImageModel = 'qwen/qwen3.8-27b';
        this._disableGroqThinking = true;
        this._tokenError = false;
        this._keyError = false;
        this._showLocalHelp = false;
        this._localLlmModel = 'unsloth/Qwen3.5-4B-GGUF:Q4_K_M';
        this._useCustomLocalLlmModel = false;
        this._whisperModel = 'tiny.en';

        this._promo = null;
        this._promoAnimate = false;
        this._promoTimer = null;

        this.boundKeydownHandler = this._handleKeydown.bind(this);
        this._initialState = Promise.all([this._loadFromStorage(), this._restoreHome()]);
    }

    async _loadFromStorage() {
        try {
            const [config, prefs, creds] = await Promise.all([
                cheatingDaddy.storage.getConfig(),
                cheatingDaddy.storage.getPreferences(),
                cheatingDaddy.storage.getCredentials().catch(() => ({})),
            ]);

            const storedMode = prefs.providerMode || 'byok';
            this._mode = storedMode === 'cloud' ? 'byok' : storedMode;

            if (storedMode === 'cloud') {
                await cheatingDaddy.storage.updatePreference('providerMode', this._mode);
            }

            // Load keys
            this._token = creds.cloudToken || '';
            this._geminiKey = (await cheatingDaddy.storage.getApiKey().catch(() => '')) || '';
            this._groqKey = (await cheatingDaddy.storage.getGroqApiKey().catch(() => '')) || '';
            this._altKey = (await cheatingDaddy.storage.getAltApiKey?.().catch(() => '')) || creds.altApiKey || '';
            this._screenProvider = config.screenProvider || 'auto';
            this._altProviderPreset = config.altProviderPreset || 'openrouter';
            this._altBaseUrl = config.altBaseUrl || 'https://openrouter.ai/api/v1';
            this._altModel = config.altModel || 'openrouter/free';
            this._openaiKey = creds.openaiKey || '';
            this._geminiLiveModel = config.geminiLiveModel || 'gemini-3.1-flash-live-preview';
            this._groqModel = config.groqModel || 'qwen/qwen3.8-27b';
            this._groqImageModel = config.groqImageModel || 'qwen/qwen3.8-27b';
            this._disableGroqThinking = config.disableGroqThinking === true;

            // Load local AI settings
            this._localLlmModel = prefs.localLlmModel || 'unsloth/Qwen3.5-4B-GGUF:Q4_K_M';
            this._useCustomLocalLlmModel = !LOCAL_LLM_PRESETS.some(preset => preset.value === this._localLlmModel);
            this._whisperModel = prefs.whisperModel || 'tiny.en';

            this.requestUpdate();
        } catch (e) {
            console.error('Error loading MainView storage:', e);
        }
    }

    connectedCallback() {
        super.connectedCallback();
        document.addEventListener('keydown', this.boundKeydownHandler);
        this._loadPromo();
    }

    async _loadPromo() {
        const promo = await cheatingDaddy.promo?.get();
        if (!promo?.src || !['image', 'video'].includes(promo.kind) || !this.isConnected) return;
        if (promoAnimated) {
            this._promo = promo;
            return;
        }
        clearTimeout(this._promoTimer);
        this._promoTimer = setTimeout(() => {
            promoAnimated = true;
            this._promoAnimate = true;
            this._promo = promo;
            cheatingDaddy.promo.viewed(promo.id);
        }, PROMO_DELAY_MS);
    }

    _renderPromo() {
        if (!this._promo) return '';
        return html`
            <button
                class="promo-card ${this._promoAnimate ? 'enter' : ''}"
                aria-label="Open offer in your browser"
                @click=${() => cheatingDaddy.promo.open(this._promo.id)}
                @animationend=${() => (this._promoAnimate = false)}
            >
                ${
                    this._promo.kind === 'video'
                        ? html`<video
                              src=${this._promo.src}
                              width="240"
                              height="180"
                              .muted=${true}
                              muted
                              autoplay
                              loop
                              playsinline
                              disablepictureinpicture
                              disableremoteplayback
                              preload="auto"
                              tabindex="-1"
                              aria-hidden="true"
                          ></video>`
                        : html`<img src=${this._promo.src} alt="" width="240" height="180" draggable="false" />`
                }
            </button>
        `;
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        document.removeEventListener('keydown', this.boundKeydownHandler);
        clearInterval(this._resendTimer);
        clearInterval(this._cooldownTimer);
        clearTimeout(this._promoTimer);
        this.shadowRoot.querySelector('.auth-dialog')?.close();
    }

    _syncCooldownTimer() {
        clearInterval(this._cooldownTimer);
        this._cooldownTimer = null;
        const plan = getPlanPresentation(this._cloudBilling, Date.now());
        if (!plan || plan.cooldownSeconds <= 0) return;
        this._cooldownNow = Date.now();
        this._cooldownTimer = setInterval(() => {
            this._cooldownNow = Date.now();
            const current = getPlanPresentation(this._cloudBilling, this._cooldownNow);
            if (!current || current.cooldownSeconds <= 0) {
                clearInterval(this._cooldownTimer);
                this._cooldownTimer = null;
                void this._refreshCloudStatus();
            }
        }, 1000);
    }

    _applyAuthState(result) {
        this._cloudUser = result?.user || null;
        this._cloudBilling = result?.billing || null;
        if (result?.dashboardUrl) this._dashboardUrl = result.dashboardUrl;
        this._syncCooldownTimer();
    }

    async _refreshCloudStatus() {
        try {
            this._applyAuthState(await window.cheatingDaddy.auth.status());
        } catch {}
    }

    updated(changedProperties) {
        super.updated(changedProperties);
        if (changedProperties.has('_showCloud')) {
            this.dispatchEvent(new CustomEvent('home-mode-changed', { detail: { cloud: this._showCloud }, bubbles: true, composed: true }));
        }
        const dialog = this.shadowRoot.querySelector('.help-dialog');
        if (this._showLocalHelp && dialog && !dialog.open) dialog.showModal();
        const login = this.shadowRoot.querySelector('.auth-dialog');
        if (this._showLogin && login && !login.open) {
            login.showModal();
            login.querySelector(this._authStep === 'code' ? '#login-code' : '#login-email')?.focus();
        }
    }

    _handleKeydown(e) {
        if (e.key === 'Escape' && this._showLocalHelp) {
            e.preventDefault();
            this._closeLocalHelp();
            return;
        }

        if (this._showLocalHelp || this._showLogin) return;
        const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
        if ((isMac ? e.metaKey : e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            this._handleStart();
        }
    }

    // ── Persistence ──

    async _saveMode(mode) {
        this._mode = mode;
        this._tokenError = false;
        this._keyError = false;
        await cheatingDaddy.storage.updatePreference('providerMode', mode);
        this.requestUpdate();
    }

    async _saveToken(val) {
        this._token = val;
        this._tokenError = false;
        try {
            const creds = await cheatingDaddy.storage.getCredentials().catch(() => ({}));
            await cheatingDaddy.storage.setCredentials({ ...creds, cloudToken: val });
        } catch (e) {}
        this.requestUpdate();
    }

    async _saveGeminiKey(val) {
        this._geminiKey = val;
        this._keyError = false;
        await cheatingDaddy.storage.setApiKey(val);
        this.requestUpdate();
    }

    async _saveGroqKey(val) {
        this._groqKey = val;
        this._keyError = false;
        await cheatingDaddy.storage.setGroqApiKey(val);
        this.requestUpdate();
    }

    async _saveAltKey(val) {
        this._altKey = val;
        this._keyError = false;
        if (cheatingDaddy.storage.setAltApiKey) {
            await cheatingDaddy.storage.setAltApiKey(val);
        } else {
            const creds = await cheatingDaddy.storage.getCredentials().catch(() => ({}));
            await cheatingDaddy.storage.setCredentials({ ...creds, altApiKey: val });
        }
        this.requestUpdate();
    }

    async _saveScreenProvider(val) {
        this._screenProvider = val;
        await cheatingDaddy.storage.updateConfig('screenProvider', val);
        this.requestUpdate();
    }

    async _saveAltProviderPreset(preset) {
        const presets = {
            openrouter: { baseUrl: 'https://openrouter.ai/api/v1', model: 'openrouter/free' },
            mistral: { baseUrl: 'https://api.mistral.ai/v1', model: 'pixtral-12b-2409' },
            nvidia: { baseUrl: 'https://integrate.api.nvidia.com/v1', model: 'nvidia/nemotron-nano-12b-v2-vl' },
            openai: { baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
            custom: { baseUrl: this._altBaseUrl || '', model: this._altModel || '' },
        };
        const chosen = presets[preset] || presets.openrouter;
        this._altProviderPreset = preset;
        if (preset !== 'custom') {
            this._altBaseUrl = chosen.baseUrl;
            this._altModel = chosen.model;
            await cheatingDaddy.storage.updateConfig('altBaseUrl', chosen.baseUrl);
            await cheatingDaddy.storage.updateConfig('altModel', chosen.model);
        }
        await cheatingDaddy.storage.updateConfig('altProviderPreset', preset);
        this.requestUpdate();
    }

    async _saveAltBaseUrl(val) {
        this._altBaseUrl = val;
        await cheatingDaddy.storage.updateConfig('altBaseUrl', val);
        this.requestUpdate();
    }

    async _saveAltModel(val) {
        this._altModel = val;
        await cheatingDaddy.storage.updateConfig('altModel', val);
        this.requestUpdate();
    }

    async _saveGeminiLiveModel(val) {
        this._geminiLiveModel = val;
        await cheatingDaddy.storage.updateConfig('geminiLiveModel', val);
        this.requestUpdate();
    }

    async _saveGroqModel(val) {
        this._groqModel = val;
        await cheatingDaddy.storage.updateConfig('groqModel', val);
        this.requestUpdate();
    }

    async _saveGroqImageModel(val) {
        this._groqImageModel = val;
        await cheatingDaddy.storage.updateConfig('groqImageModel', val);
        this.requestUpdate();
    }

    async _saveDisableGroqThinking(disabled) {
        this._disableGroqThinking = disabled;
        await cheatingDaddy.storage.updateConfig('disableGroqThinking', disabled);
        this.requestUpdate();
    }

    async _saveOpenaiKey(val) {
        this._openaiKey = val;
        try {
            const creds = await cheatingDaddy.storage.getCredentials().catch(() => ({}));
            await cheatingDaddy.storage.setCredentials({ ...creds, openaiKey: val });
        } catch (e) {}
        this.requestUpdate();
    }

    async _saveLocalLlmModel(val) {
        this._localLlmModel = val;
        await cheatingDaddy.storage.updatePreference('localLlmModel', val);
        this.requestUpdate();
    }

    async _selectLocalLlmModel(value) {
        if (value === 'custom') {
            this._useCustomLocalLlmModel = true;
            this.requestUpdate();
            return;
        }

        this._useCustomLocalLlmModel = false;
        await this._saveLocalLlmModel(value);
    }

    async _saveWhisperModel(val) {
        this._whisperModel = val;
        await cheatingDaddy.storage.updatePreference('whisperModel', val);
        this.requestUpdate();
    }

    _handleProfileChange(e) {
        this.onProfileChange(e.target.value);
    }

    _openLocalHelp() {
        this._showLocalHelp = true;
    }

    _closeLocalHelp() {
        this.shadowRoot.querySelector('.help-dialog')?.close();
        this._showLocalHelp = false;
    }

    _handleHelpDialogClick(e) {
        if (e.target !== e.currentTarget) return;
        const bounds = e.currentTarget.getBoundingClientRect();
        if (e.clientX < bounds.left || e.clientX > bounds.right || e.clientY < bounds.top || e.clientY > bounds.bottom) {
            this._closeLocalHelp();
        }
    }

    // ── Start ──

    _handleStart() {
        if (this._showCloud || this.isInitializing || this.downloadProgress.active) return;

        if (this._mode === 'byok') {
            if (!this._geminiKey.trim() && !this._groqKey.trim() && !this._altKey.trim()) {
                this._keyError = true;
                this.requestUpdate();
                return;
            }
        } else if (this._mode === 'local') {
            if (!this._localLlmModel.trim()) {
                return;
            }
        }

        this.onStart();
    }

    triggerApiKeyError() {
        this._keyError = this._mode !== 'local';
        this.requestUpdate();
        setTimeout(() => {
            this._tokenError = false;
            this._keyError = false;
            this.requestUpdate();
        }, 2000);
    }

    // ── Render helpers ──

    _renderStartButton() {
        const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
        const isDownloading = this._mode === 'local' && this.downloadProgress.active;
        const percentage = this.downloadProgress.percentage;
        const hasPercentage = Number.isFinite(percentage);

        const cmdIcon = html`<svg width="12" height="12" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
            <path
                d="M180,144H160V112h20a36,36,0,1,0-36-36V96H112V76a36,36,0,1,0-36,36H96v32H76a36,36,0,1,0,36,36V160h32v20a36,36,0,1,0,36-36ZM160,76a20,20,0,1,1,20,20H160ZM56,76a20,20,0,0,1,40,0V96H76A20,20,0,0,1,56,76ZM96,180a20,20,0,1,1-20-20H96Zm16-68h32v32H112Zm68,88a20,20,0,0,1-20-20V160h20a20,20,0,0,1,0,40Z"
            />
        </svg>`;
        const ctrlIcon = html`<svg width="12" height="12" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
            <path
                d="M224,48H32A16,16,0,0,0,16,64V192a16,16,0,0,0,16,16H224a16,16,0,0,0,16-16V64A16,16,0,0,0,224,48Zm0,144H32V64H224V192Zm-16-64a8,8,0,0,1-8,8H56a8,8,0,0,1,0-16H200A8,8,0,0,1,208,128Zm0-32a8,8,0,0,1-8,8H56a8,8,0,0,1,0-16H200A8,8,0,0,1,208,96ZM72,160a8,8,0,0,1-8,8H56a8,8,0,0,1,0-16h8A8,8,0,0,1,72,160Zm96,0a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,160Zm40,0a8,8,0,0,1-8,8h-8a8,8,0,0,1,0-16h8A8,8,0,0,1,208,160Z"
            />
        </svg>`;
        const enterIcon = html`<svg width="12" height="12" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
            <path
                d="M200,32V176a8,8,0,0,1-8,8H67.31l34.35,34.34a8,8,0,0,1-11.32,11.32l-48-48a8,8,0,0,1,0-11.32l48-48a8,8,0,0,1,11.32,11.32L67.31,168H184V32a8,8,0,0,1,16,0Z"
            />
        </svg>`;

        return html`
            <button
                class="start-button ${this.isInitializing || isDownloading ? 'disabled' : ''}"
                ?disabled=${this.isInitializing || isDownloading}
                @click=${() => this._handleStart()}
            >
                ${
                    isDownloading
                        ? html`<span
                              class="download-progress-fill ${hasPercentage ? '' : 'indeterminate'}"
                              style=${hasPercentage ? `width: ${percentage}%` : ''}
                          ></span>`
                        : ''
                }
                <span class="btn-label">
                    ${isDownloading ? (hasPercentage ? `${percentage}%` : 'Preparing...') : 'Start Session'}
                    ${isDownloading ? '' : html`<span class="shortcut-hint">${isMac ? cmdIcon : ctrlIcon}${enterIcon}</span>`}
                </span>
            </button>
            ${
                isDownloading
                    ? html`
                          <div class="download-controls">
                              <span>Downloading: ${this.downloadProgress.label || 'Local AI files'}</span>
                              <button class="download-cancel" @click=${() => this.onCancelDownload()}>Cancel</button>
                          </div>
                      `
                    : ''
            }
        `;
    }

    _renderDivider() {
        return html`
            <div class="divider">
                <div class="divider-line"></div>
                <span class="divider-text">or</span>
                <div class="divider-line"></div>
            </div>
        `;
    }

    // ── Cloud mode ──
    // Cloud UI intentionally disabled. Backend cloud wiring is still present in
    // the codebase, but the renderer no longer exposes this setup path.

    // ── BYOK mode ──

    _renderConfigChevron() {
        return html`
            <svg class="config-chevron" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                <path d="M213.66,101.66l-80,80a8,8,0,0,1-11.32,0l-80-80A8,8,0,0,1,53.66,90.34L128,164.69l74.34-74.35a8,8,0,0,1,11.32,11.32Z" />
            </svg>
        `;
    }

    _renderByokMode() {
        return html`
            <details class="config-section">
                <summary class="config-summary">
                    <span class="config-summary-text">
                        <span class="config-summary-title">Transcription</span>
                        <span class="config-summary-description">Gemini Live connection</span>
                    </span>
                    ${this._renderConfigChevron()}
                </summary>
                <div class="config-content">
                    <div class="form-group">
                        <label class="form-label" for="gemini-key">Gemini API Key</label>
                        <input
                            id="gemini-key"
                            type="password"
                            placeholder="Required"
                            .value=${this._geminiKey}
                            @input=${e => this._saveGeminiKey(e.target.value)}
                            class=${this._keyError ? 'error' : ''}
                        />
                        <div class="form-hint">
                            <button type="button" class="link" @click=${() => this.onExternalLink('https://aistudio.google.com/apikey')}>
                                Get Gemini key
                            </button>
                        </div>
                    </div>

                    <div class="form-group">
                        <label class="form-label" for="gemini-model">Gemini Live Model</label>
                        <input
                            id="gemini-model"
                            type="text"
                            .value=${this._geminiLiveModel}
                            @input=${e => this._saveGeminiLiveModel(e.target.value)}
                        />
                    </div>
                </div>
            </details>

            <details class="config-section">
                <summary class="config-summary">
                    <span class="config-summary-text">
                        <span class="config-summary-title">AI responses</span>
                        <span class="config-summary-description">Groq key and response model</span>
                    </span>
                    ${this._renderConfigChevron()}
                </summary>
                <div class="config-content">
                    <div class="form-group">
                        <label class="form-label" for="groq-key">Groq API Key</label>
                        <input
                            id="groq-key"
                            type="password"
                            placeholder="Optional"
                            .value=${this._groqKey}
                            @input=${e => this._saveGroqKey(e.target.value)}
                        />
                        <div class="form-hint">
                            <button type="button" class="link" @click=${() => this.onExternalLink('https://console.groq.com/keys')}>
                                Get Groq key
                            </button>
                        </div>
                    </div>

                    <div class="form-group">
                        <label class="form-label" for="groq-model">Groq Model</label>
                        <input id="groq-model" type="text" .value=${this._groqModel} @input=${e => this._saveGroqModel(e.target.value)} />
                    </div>

                    <div class="form-group">
                        <label class="form-label" for="groq-image-model">Groq Image Model</label>
                        <input
                            id="groq-image-model"
                            type="text"
                            .value=${this._groqImageModel}
                            @input=${e => this._saveGroqImageModel(e.target.value)}
                        />
                    </div>

                    <label class="config-checkbox">
                        <input
                            type="checkbox"
                            .checked=${this._disableGroqThinking}
                            @change=${e => this._saveDisableGroqThinking(e.target.checked)}
                        />
                        <span class="config-checkbox-text">
                            <span class="config-summary-title">Disable thinking</span>
                            <span class="config-summary-description">Faster responses with less internal reasoning</span>
                        </span>
                    </label>

                    <div class="form-group">
                        <label class="form-label" for="screen-provider">Analyze Screen Provider</label>
                        <select id="screen-provider" .value=${this._screenProvider} @change=${e => this._saveScreenProvider(e.target.value)}>
                            <option value="auto" ?selected=${this._screenProvider === 'auto'}>Auto (Rotate Gemini + Groq + Alternative API)</option>
                            <option value="groq" ?selected=${this._screenProvider === 'groq'}>
                                Groq first (qwen3.8-27b · 100/day, then fallback)
                            </option>
                            <option value="alt" ?selected=${this._screenProvider === 'alt'}>
                                Alternative Vision API first (OpenRouter / Custom)
                            </option>
                            <option value="gemini" ?selected=${this._screenProvider === 'gemini'}>
                                Gemini first (multi-model pool, then fallback)
                            </option>
                        </select>
                        <div class="form-hint">
                            Auto seamlessly rotates across free Gemini models, Groq Vision, and Alternative API when any limit is reached.
                        </div>
                    </div>

                    <div class="config-note">
                        If the Groq API key is empty, Gemini Live is used for answers instead. Its answer quality may be lower.
                    </div>
                </div>
            </details>

            <details class="config-section">
                <summary class="config-summary">
                    <span class="config-summary-text">
                        <span class="config-summary-title">Alternative Vision API</span>
                        <span class="config-summary-description"
                            >OpenRouter, Mistral, NVIDIA NIM, or custom endpoint for extra Analyze Screen quota</span
                        >
                    </span>
                    ${this._renderConfigChevron()}
                </summary>
                <div class="config-content">
                    <div class="form-group">
                        <label class="form-label" for="alt-provider-preset">Provider</label>
                        <select
                            id="alt-provider-preset"
                            .value=${this._altProviderPreset}
                            @change=${e => this._saveAltProviderPreset(e.target.value)}
                        >
                            <option value="openrouter" ?selected=${this._altProviderPreset === 'openrouter'}>
                                OpenRouter (Free vision router · 50–1,000/day)
                            </option>
                            <option value="mistral" ?selected=${this._altProviderPreset === 'mistral'}>Mistral AI (Pixtral / Mistral Small)</option>
                            <option value="nvidia" ?selected=${this._altProviderPreset === 'nvidia'}>NVIDIA NIM (Nemotron Vision)</option>
                            <option value="openai" ?selected=${this._altProviderPreset === 'openai'}>OpenAI (GPT-4o mini)</option>
                            <option value="custom" ?selected=${this._altProviderPreset === 'custom'}>Custom OpenAI-Compatible URL</option>
                        </select>
                    </div>

                    <div class="form-group">
                        <label class="form-label" for="alt-api-key">Alternative API Key</label>
                        <input
                            id="alt-api-key"
                            type="password"
                            placeholder="Optional — used as fallback or primary for Analyze Screen"
                            .value=${this._altKey}
                            @input=${e => this._saveAltKey(e.target.value)}
                        />
                        <div class="form-hint">
                            ${
                                this._altProviderPreset === 'openrouter'
                                    ? html`<button type="button" class="link" @click=${() => this.onExternalLink('https://openrouter.ai/keys')}>
                                          Get free OpenRouter key
                                      </button>`
                                    : this._altProviderPreset === 'mistral'
                                      ? html`<button
                                            type="button"
                                            class="link"
                                            @click=${() => this.onExternalLink('https://console.mistral.ai/api-keys')}
                                        >
                                            Get Mistral key
                                        </button>`
                                      : this._altProviderPreset === 'nvidia'
                                        ? html`<button type="button" class="link" @click=${() => this.onExternalLink('https://build.nvidia.com')}>
                                              Get NVIDIA NIM key
                                          </button>`
                                        : this._altProviderPreset === 'openai'
                                          ? html`<button
                                                type="button"
                                                class="link"
                                                @click=${() => this.onExternalLink('https://platform.openai.com/api-keys')}
                                            >
                                                Get OpenAI key
                                            </button>`
                                          : html`<span>Works with any OpenAI-compatible /v1/chat/completions vision endpoint.</span>`
                            }
                        </div>
                    </div>

                    <div class="form-group">
                        <label class="form-label" for="alt-base-url">Base URL</label>
                        <input
                            id="alt-base-url"
                            type="text"
                            placeholder="https://openrouter.ai/api/v1"
                            .value=${this._altBaseUrl}
                            @input=${e => this._saveAltBaseUrl(e.target.value)}
                        />
                    </div>

                    <div class="form-group">
                        <label class="form-label" for="alt-model">Vision Model</label>
                        <input
                            id="alt-model"
                            type="text"
                            placeholder="openrouter/free"
                            .value=${this._altModel}
                            @input=${e => this._saveAltModel(e.target.value)}
                        />
                        <div class="form-hint">
                            With OpenRouter free, Optimus also auto-rotates across free Nemotron & Gemma vision models on rate limit.
                        </div>
                    </div>
                </div>
            </details>

            ${this._renderStartButton()} ${this._renderDivider()}

            <div class="mode-links" style="gap: 16px; flex-wrap: wrap;">
                <button class="mode-link" @click=${() => this._saveMode('local')}>Use local AI</button>
                <button class="mode-link" @click=${this._openCloud}>Optimus Cloud</button>
            </div>
        `;
    }

    // ── Local AI mode ──

    _renderLocalMode() {
        return html`
            <details class="config-section">
                <summary class="config-summary">
                    <span class="config-summary-text">
                        <span class="config-summary-title">Language model</span>
                        <span class="config-summary-description">Local GGUF model</span>
                    </span>
                    ${this._renderConfigChevron()}
                </summary>
                <div class="config-content">
                    <div class="form-group">
                        <label class="form-label" for="local-model">Model</label>
                        <select
                            id="local-model"
                            .value=${this._useCustomLocalLlmModel ? 'custom' : this._localLlmModel}
                            @change=${event => this._selectLocalLlmModel(event.target.value)}
                        >
                            ${LOCAL_LLM_PRESETS.map(preset => html`<option value=${preset.value} ?selected=${!this._useCustomLocalLlmModel && this._localLlmModel === preset.value}>${preset.label}</option>`)}
                            <option value="custom" ?selected=${this._useCustomLocalLlmModel}>Custom Hugging Face model or local GGUF…</option>
                        </select>
                        ${
                            this._useCustomLocalLlmModel
                                ? html`
                                      <input
                                          type="text"
                                          aria-label="Custom model path"
                                          placeholder="owner/repository:quant or /absolute/model.gguf"
                                          .value=${this._localLlmModel}
                                          @input=${event => this._saveLocalLlmModel(event.target.value)}
                                      />
                                  `
                                : ''
                        }
                        <div class="form-hint">Sizes include the vision model. Q4 uses less memory; Q8 preserves more quality.</div>
                    </div>
                </div>
            </details>

            <details class="config-section">
                <summary class="config-summary">
                    <span class="config-summary-text">
                        <span class="config-summary-title">Transcription</span>
                        <span class="config-summary-description">Whisper speech-to-text model</span>
                    </span>
                    ${this._renderConfigChevron()}
                </summary>
                <div class="config-content">
                    <div class="form-group">
                        <div class="whisper-label-row">
                            <label class="form-label" for="whisper-model">Whisper Model</label>
                            ${this.whisperDownloading ? html`<div class="whisper-spinner"></div>` : ''}
                        </div>
                        <select id="whisper-model" .value=${this._whisperModel} @change=${e => this._saveWhisperModel(e.target.value)}>
                            <option value="tiny.en" ?selected=${this._whisperModel === 'tiny.en'}>Tiny English (75 MB, fastest)</option>
                            <option value="base.en" ?selected=${this._whisperModel === 'base.en'}>Base English (142 MB)</option>
                            <option value="small.en" ?selected=${this._whisperModel === 'small.en'}>Small English (466 MB, most accurate)</option>
                        </select>
                        <div class="form-hint">${this.whisperDownloading ? 'Downloading model...' : 'Downloaded automatically on first use'}</div>
                    </div>
                </div>
            </details>

            ${this._renderStartButton()} ${this._renderDivider()}
            <div class="mode-links" style="gap: 16px; flex-wrap: wrap;">
                <button class="mode-link" @click=${() => this._saveMode('byok')}>Use own API keys</button>
                <button class="mode-link" @click=${this._openCloud}>Optimus Cloud</button>
            </div>
        `;
    }

    async _rememberLocal(value) {
        try {
            await cheatingDaddy.storage.updatePreference('lastOpenedLocal', value);
        } catch (error) {
            console.error('Could not save home preference:', error);
        }
    }

    async _restoreHome() {
        const selection = this._homeSelection;
        try {
            const [prefs, result, apiKey] = await Promise.all([
                cheatingDaddy.storage.getPreferences(),
                window.cheatingDaddy.auth.status(),
                cheatingDaddy.storage.getApiKey().catch(() => ''),
            ]);
            this._applyAuthState(result);
            if (result.user) await this._rememberLocal(false);
            // Keep existing BYOK/Local users in their chosen mode unless signed into Cloud
            const hasByokKey = Boolean(apiKey && apiKey.trim());
            const wantsLocalOrByok = prefs.lastOpenedLocal === true || hasByokKey || prefs.providerMode === 'byok' || prefs.providerMode === 'local';
            if (this._homeSelection === selection) {
                this._showCloud = Boolean(result.user) || (!wantsLocalOrByok && prefs.lastOpenedLocal !== true);
            }
        } catch (error) {
            this._cloudAuthError = error.message || 'Could not check your login. Please try again.';
            this._cloudAuthErrorCode = error.code || '';
        } finally {
            this._authLoading = false;
        }
    }

    async openCloudLogin() {
        await this._initialState;
        await this._openCloud();
        if (!this._cloudUser) this._openLogin();
    }

    async _openLocal() {
        this._homeSelection = 'local';
        this._showCloud = false;
        await this._initialState;
        if (this._homeSelection === 'local') await this._rememberLocal(!this._cloudUser);
    }

    async _openCloud() {
        this._homeSelection = 'cloud';
        void this._rememberLocal(false);
        this._showCloud = true;
        this._authLoading = true;
        this._cloudAuthError = '';
        this._cloudAuthErrorCode = '';
        try {
            this._applyAuthState(await window.cheatingDaddy.auth.status());
        } catch (error) {
            this._applyAuthState({ user: null, billing: null });
            this._cloudAuthError = error.message || 'Could not check your login. Please try again.';
            this._cloudAuthErrorCode = error.code || '';
        } finally {
            this._authLoading = false;
        }
    }

    _openLogin() {
        this._showLogin = true;
        this._authError = '';
        this._cloudAuthError = '';
        clearInterval(this._resendTimer);
        const updateCountdown = () => {
            this._resendSeconds = Math.max(0, Math.ceil((this._resendUntil - Date.now()) / 1000));
        };
        updateCountdown();
        this._resendTimer = setInterval(updateCountdown, 1000);
    }

    _closeLogin(event) {
        event?.preventDefault();
        if (this._authBusy) return;
        this.shadowRoot.querySelector('.auth-dialog')?.close();
        this._showLogin = false;
        this._authCode = '';
        this._authError = '';
        clearInterval(this._resendTimer);
    }

    async _sendAuthCode() {
        if (this._authBusy) return;
        this._authBusy = true;
        this._authError = '';
        try {
            this._authEmail = this._authEmail.trim().toLowerCase();
            const result = await window.cheatingDaddy.auth.sendCode(this._authEmail);
            this._authStep = 'code';
            this._authCode = '';
            this._resendSeconds = Math.max(1, Math.min(600, result.resendAfter || 60));
            this._resendUntil = Date.now() + this._resendSeconds * 1000;
        } catch (error) {
            this._authError = error.message || 'Could not send a code. Please try again.';
        } finally {
            this._authBusy = false;
            await this.updateComplete;
            if (this._authStep === 'code') this.shadowRoot.querySelector('#login-code')?.focus();
        }
    }

    async _submitLogin(event) {
        event.preventDefault();
        if (this._authBusy) return;
        if (this._authStep === 'email') return this._sendAuthCode();
        this._authBusy = true;
        this._authError = '';
        try {
            const result = await window.cheatingDaddy.auth.verifyCode(this._authEmail, this._authCode);
            this._applyAuthState(result);
            await this._rememberLocal(false);
            this._authBusy = false;
            this._closeLogin();
            this._authStep = 'email';
        } catch (error) {
            this._authError = error.message || 'Could not verify the code. Please try again.';
        } finally {
            this._authBusy = false;
        }
    }

    async _changeLoginEmail() {
        this._authStep = 'email';
        this._authCode = '';
        this._authError = '';
        await this.updateComplete;
        this.shadowRoot.querySelector('#login-email')?.focus();
    }

    _renderLoginDialog() {
        return html`
            <dialog class="auth-dialog" aria-labelledby="login-title" aria-describedby="login-description" @cancel=${this._closeLogin}>
                <div class="help-dialog-header">
                    <div id="login-title" class="help-dialog-title">Log in to Cloud</div>
                    <button class="help-btn" type="button" aria-label="Close login" ?disabled=${this._authBusy} @click=${this._closeLogin}>
                        <svg width="18" height="18" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                            <path
                                d="M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66a8,8,0,0,1,11.32-11.32L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z"
                            />
                        </svg>
                    </button>
                </div>
                <form class="auth-form" @submit=${this._submitLogin} aria-busy=${this._authBusy}>
                    <p id="login-description" class="auth-copy">
                        ${this._authStep === 'email' ? 'Enter your email to receive a login code.' : 'Enter the six-digit code sent to your email.'}
                    </p>
                    ${
                        this._authStep === 'email'
                            ? html`
                                  <label for="login-email"
                                      >Email address
                                      <input
                                          id="login-email"
                                          type="email"
                                          autocomplete="email"
                                          placeholder="you@example.com"
                                          maxlength="254"
                                          required
                                          .value=${this._authEmail}
                                          ?disabled=${this._authBusy}
                                          @input=${event => {
                                              this._authEmail = event.target.value;
                                              this._authError = '';
                                          }}
                                      />
                                  </label>
                              `
                            : ''
                    }
                    ${
                        this._authStep === 'code'
                            ? html`
                                  <label for="login-code"
                                      >Verification code
                                      <input
                                          id="login-code"
                                          type="text"
                                          inputmode="numeric"
                                          autocomplete="one-time-code"
                                          pattern="[0-9]{6}"
                                          minlength="6"
                                          maxlength="6"
                                          placeholder="123456"
                                          required
                                          .value=${this._authCode}
                                          ?disabled=${this._authBusy}
                                          aria-invalid=${Boolean(this._authError)}
                                          aria-describedby="login-error"
                                          @input=${event => {
                                              this._authCode = event.target.value.replace(/\D/g, '').slice(0, 6);
                                              event.target.value = this._authCode;
                                              this._authError = '';
                                          }}
                                      />
                                  </label>
                              `
                            : ''
                    }
                    <div id="login-error" class="auth-error" role="alert" ?hidden=${!this._authError}>${this._authError}</div>
                    <button class="start-button" type="submit" ?disabled=${this._authBusy}>
                        ${this._authBusy ? (this._authStep === 'email' ? 'Sending code…' : 'Verifying…') : this._authStep === 'email' ? 'Continue' : 'Verify & log in'}
                    </button>
                    ${
                        this._authStep === 'code'
                            ? html`
                                  <div class="auth-links">
                                      <button class="auth-text-button" type="button" ?disabled=${this._authBusy} @click=${this._changeLoginEmail}>
                                          Change email
                                      </button>
                                      <button
                                          class="auth-text-button"
                                          type="button"
                                          ?disabled=${this._authBusy || this._resendSeconds > 0}
                                          @click=${this._sendAuthCode}
                                      >
                                          ${this._resendSeconds > 0 ? `Resend in ${this._resendSeconds}s` : 'Resend code'}
                                      </button>
                                  </div>
                              `
                            : ''
                    }
                </form>
            </dialog>
        `;
    }

    _renderCloudScreen() {
        const plan = this._cloudUser ? getPlanPresentation(this._cloudBilling, this._cooldownNow) : null;
        const startBlocked = Boolean(this._cloudUser && plan && !plan.canStart);
        const buttonLabel = this._cloudStarting
            ? 'Connecting…'
            : this._authLoading
              ? 'Checking login…'
              : !this._cloudUser
                ? 'Log in'
                : plan && plan.cooldownSeconds > 0
                  ? `Wait ${formatCooldownClock(plan.cooldownSeconds)}`
                  : startBlocked
                    ? plan.actionLabel
                    : 'Start Session';

        return html`
            <div class="cloud-screen">
                <div class="form-wrapper">
                    <div class="title-row"><div class="page-title">Optimus (Cloud)</div></div>
                    <div class="page-subtitle">
                        ${plan ? `${plan.badge} · ${plan.detail}` : 'Live answers and screen assistance, powered by the cloud'}
                    </div>
                    <button
                        class="start-button"
                        type="button"
                        ?disabled=${this._authLoading || this._cloudStarting || Boolean(plan && plan.cooldownSeconds > 0) || Boolean(this._cloudBilling?.blocked)}
                        @click=${async () => {
                            if (!this._cloudUser) return this._openLogin();
                            if (this._cloudStarting) return;
                            if (plan && !plan.canStart) {
                                this.onExternalLink(this._dashboardUrl);
                                return;
                            }
                            this._cloudStarting = true;
                            this._cloudAuthError = '';
                            this._cloudAuthErrorCode = '';
                            try {
                                await this.onCloudStart();
                            } catch (error) {
                                this._cloudAuthError = error.message || 'Could not start Cloud.';
                                this._cloudAuthErrorCode = error.code || '';
                                if (isBillingErrorCode(error.code)) void this._refreshCloudStatus();
                            } finally {
                                this._cloudStarting = false;
                            }
                        }}
                    >
                        ${buttonLabel}
                    </button>
                    ${
                        this._cloudAuthError
                            ? html`
                                  <p class="auth-error cloud-auth-error" role="alert">
                                      ${this._cloudAuthError}
                                      ${
                                          isBillingErrorCode(this._cloudAuthErrorCode) || this._cloudAuthErrorCode === 'session_running'
                                              ? html`
                                                    <button
                                                        type="button"
                                                        class="auth-text-button"
                                                        style="margin-left:8px;"
                                                        @click=${() => this.onExternalLink(this._dashboardUrl)}
                                                    >
                                                        Open dashboard
                                                    </button>
                                                `
                                              : ''
                                      }
                                  </p>
                              `
                            : ''
                    }
                    ${
                        this._cloudUser && plan?.canStart
                            ? html`
                                  <button
                                      type="button"
                                      class="auth-text-button"
                                      style="margin-top:8px;"
                                      @click=${() => this.onExternalLink(this._dashboardUrl)}
                                  >
                                      ${plan.actionLabel}
                                  </button>
                              `
                            : ''
                    }
                </div>
                <div class="cloud-footer" style="display:flex; gap:16px; justify-content:center;">
                    <button
                        class="cloud-back"
                        @click=${() => {
                            this._homeSelection = 'byok';
                            this._showCloud = false;
                            void this._saveMode('byok');
                            void this._rememberLocal(true);
                        }}
                    >
                        Use own API keys
                    </button>
                    <button class="cloud-back" @click=${() => this.shadowRoot.querySelector('.local-switch-dialog').showModal()}>Use Local AI</button>
                </div>
            </div>
            <dialog class="local-switch-dialog" aria-labelledby="local-switch-title" aria-describedby="local-switch-description">
                <div id="local-switch-title" class="help-dialog-title">Before you switch to Local AI</div>
                <p id="local-switch-description" class="local-switch-copy">
                    Local AI can give lower-quality or inaccurate answers and may slow down your computer, depending on your hardware and model. We
                    recommend Cloud for better responses and a smoother experience.
                </p>
                <div class="local-switch-actions">
                    <button
                        class="local-switch-secondary"
                        type="button"
                        @click=${() => {
                            this.shadowRoot.querySelector('.local-switch-dialog').close();
                            return this._openLocal();
                        }}
                    >
                        Continue to Local AI
                    </button>
                    <button
                        class="help-cloud-btn"
                        type="button"
                        autofocus
                        @click=${() => this.shadowRoot.querySelector('.local-switch-dialog').close()}
                    >
                        Use Cloud
                    </button>
                </div>
            </dialog>
            ${this._showLogin ? this._renderLoginDialog() : ''}
        `;
    }

    // ── Main render ──

    render() {
        return html`${this._renderHome()}${this._renderPromo()}`;
    }

    _renderHome() {
        if (this._showCloud) return this._renderCloudScreen();
        const helpIcon = html`<svg width="24" height="24" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
            <path
                d="M140,180a12,12,0,1,1-12-12A12,12,0,0,1,140,180ZM128,72c-22.06,0-40,16.15-40,36v4a8,8,0,0,0,16,0v-4c0-11,10.77-20,24-20s24,9,24,20-10.77,20-24,20a8,8,0,0,0-8,8v8a8,8,0,0,0,16,0v-.72c18.24-3.35,32-17.9,32-35.28C168,88.15,150.06,72,128,72Zm104,56A104,104,0,1,1,128,24,104.11,104.11,0,0,1,232,128Zm-16,0a88,88,0,1,0-88,88A88.1,88.1,0,0,0,216,128Z"
            />
        </svg>`;
        const closeIcon = html`<svg width="24" height="24" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
            <path
                d="M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z"
            />
        </svg>`;

        return html`
            <div class="form-wrapper">
                ${
                    this._mode === 'local'
                        ? html`
                              <div class="title-row">
                                  <div class="page-title">Optimus (Local)</div>
                                  <button class="help-btn" @click=${this._openLocalHelp} aria-label="Open Local AI help">${helpIcon}</button>
                              </div>
                          `
                        : html` <div class="page-title">${html`Optimus <span class="mode-suffix">BYOK</span>`}</div> `
                }
                <div class="page-subtitle">${this._mode === 'byok' ? 'Bring your own API keys' : 'Run models locally on your machine'}</div>

                ${this._mode === 'byok' ? this._renderByokMode() : ''} ${this._mode === 'local' ? this._renderLocalMode() : ''}
            </div>
            ${this._mode === 'local' && this._showLocalHelp ? this._renderLocalHelp(closeIcon) : ''}
        `;
    }

    _renderLocalHelp(closeIcon) {
        return html`
            <dialog class="help-dialog" aria-labelledby="local-help-title" @cancel=${this._closeLocalHelp} @click=${this._handleHelpDialogClick}>
                <div class="help-dialog-header">
                    <div id="local-help-title" class="help-dialog-title">Local AI setup</div>
                    <button class="help-btn" @click=${this._closeLocalHelp} aria-label="Close Local AI help">${closeIcon}</button>
                </div>

                <div class="help-content">
                    <div class="help-section">
                        <div class="help-section-title">Native local AI</div>
                        <div class="help-section-text">
                            Optimus runs llama.cpp and whisper.cpp directly. Everything stays on your computer — no external AI service or Ollama
                            installation is required.
                        </div>
                    </div>

                    <div class="help-section">
                        <div class="help-section-title">Automatic setup</div>
                        <div class="help-section-text">
                            The correct native runners, selected Whisper model, and language model are downloaded and checksum-verified on first use.
                            They are stored in the Optimus config directory.
                        </div>
                    </div>

                    <div class="help-section">
                        <div class="help-section-title">Default model</div>
                        <div class="help-models">
                            <div class="help-model">
                                <span class="help-model-name">Qwen3.5 4B Q4_K_M</span><span>About 2.7 GB — balanced local quality and speed</span>
                            </div>
                        </div>
                    </div>

                    <div class="help-section">
                        <div class="help-section-title">Whisper</div>
                        <div class="help-section-text">
                            The selected whisper.cpp model is downloaded automatically once and kept in the config directory.
                        </div>
                    </div>

                    ${
                        /* BYOK help entry point paused.
                    <hr class="help-divider" />

                    <div class="help-section">
                        <div class="help-section-title">Computer hanging or slow?</div>
                        <div class="help-section-text">
                            Running models locally uses a lot of RAM and CPU. If your computer slows down or freezes, it's likely the LLM. Switch back
                            to BYOK mode if you want to use a hosted provider instead.
                        </div>
                    </div>

                    <button
                        class="help-cloud-btn"
                        @click=${() => {
                            this._closeLocalHelp();
                            this._saveMode('byok');
                        }}
                    >
                        Switch to BYOK
                    </button>
                    */ ''
                    }
                </div>
            </dialog>
        `;
    }
}

customElements.define('main-view', MainView);
