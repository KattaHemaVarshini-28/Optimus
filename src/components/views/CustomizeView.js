import { brandStyles } from '../brandStyles.js';
import { DEFAULT_DASHBOARD_URL, getPlanPresentation } from '../billingUtils.js';
import { html, css, LitElement } from '../../assets/lit-core-2.7.4.min.js';
import { unifiedPageStyles } from './sharedPageStyles.js';

// Physical keys (KeyboardEvent.code) mapped to Electron accelerator names.
const CODE_KEYS = {
    ArrowUp: 'Up',
    ArrowDown: 'Down',
    ArrowLeft: 'Left',
    ArrowRight: 'Right',
    Enter: 'Enter',
    NumpadEnter: 'Enter',
    Space: 'Space',
    Backspace: 'Backspace',
    Delete: 'Delete',
    Insert: 'Insert',
    Home: 'Home',
    End: 'End',
    PageUp: 'PageUp',
    PageDown: 'PageDown',
    Minus: '-',
    Equal: '=',
    BracketLeft: '[',
    BracketRight: ']',
    Backslash: '\\',
    Semicolon: ';',
    Quote: "'",
    Comma: ',',
    Period: '.',
    Slash: '/',
    Backquote: '`',
    NumpadAdd: 'numadd',
    NumpadSubtract: 'numsub',
    NumpadMultiply: 'nummult',
    NumpadDivide: 'numdiv',
    NumpadDecimal: 'numdec',
};

/**
 * The accelerator key for a key press, or null if it can't be a shortcut.
 * Uses the physical key so Option and Shift don't change it (Option+J types ∆ on a Mac),
 * but keeps the printed letter for plain presses so non-US layouts record what the key shows.
 */
function shortcutKey(e) {
    if (CODE_KEYS[e.code]) return CODE_KEYS[e.code];
    if (/^F([1-9]|1\d|2[0-4])$/.test(e.code)) return e.code;
    const numpad = /^Numpad(\d)$/.exec(e.code);
    if (numpad) return `num${numpad[1]}`;
    const key = /^(?:Key|Digit)([A-Z0-9])$/.exec(e.code);
    if (!key) return null;
    if (!e.altKey && !e.shiftKey && /^[a-z0-9]$/i.test(e.key)) return e.key.toUpperCase();
    return key[1];
}

export class CustomizeView extends LitElement {
    static styles = [
        unifiedPageStyles,
        css`
            .danger-surface {
                border-color: var(--danger);
            }

            .warning-callout {
                position: relative;
                margin-top: 4px;
                padding: 8px 12px;
                border: 1px solid var(--danger);
                border-radius: var(--radius-sm);
                color: var(--danger);
                font-size: var(--font-size-xs);
                line-height: 1.4;
                background: rgba(239, 68, 68, 0.06);
            }

            .warning-callout::before {
                content: '';
                position: absolute;
                top: -6px;
                left: 16px;
                width: 10px;
                height: 10px;
                background: var(--bg-surface);
                border-top: 1px solid var(--danger);
                border-left: 1px solid var(--danger);
                transform: rotate(45deg);
            }

            .toggle-row {
                display: flex;
                align-items: center;
                gap: var(--space-sm);
                padding: var(--space-sm);
                border: 1px solid var(--border);
                border-radius: var(--radius-sm);
                background: var(--bg-elevated);
            }

            .toggle-input {
                width: 14px;
                height: 14px;
                accent-color: var(--text-primary);
                cursor: pointer;
            }

            .toggle-label {
                color: var(--text-primary);
                font-size: var(--font-size-sm);
                cursor: pointer;
                user-select: none;
            }

            .slider-wrap {
                display: flex;
                flex-direction: column;
                align-items: stretch;
                gap: var(--space-xs);
            }

            .slider-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: var(--space-sm);
            }

            .slider-value {
                font-family: var(--font-mono);
                font-size: var(--font-size-xs);
                color: var(--text-secondary);
                background: var(--bg-elevated);
                border: 1px solid var(--border);
                border-radius: var(--radius-sm);
                padding: 2px 8px;
            }

            .slider-input {
                -webkit-appearance: none;
                appearance: none;
                width: 100%;
                height: 4px;
                border-radius: 2px;
                background: var(--border);
                outline: none;
                cursor: pointer;
            }

            .slider-input::-webkit-slider-thumb {
                -webkit-appearance: none;
                appearance: none;
                width: 14px;
                height: 14px;
                border-radius: 50%;
                background: var(--text-primary);
                border: none;
            }

            .slider-input::-moz-range-thumb {
                width: 14px;
                height: 14px;
                border-radius: 50%;
                background: var(--text-primary);
                border: none;
            }

            .keybind-row {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: var(--space-sm) 0;
                border-bottom: 1px solid var(--border);
            }

            .keybind-row:last-of-type {
                border-bottom: none;
            }

            .keybind-name {
                color: var(--text-secondary);
                font-size: var(--font-size-sm);
            }

            .keybind-note {
                color: var(--text-muted);
                font-size: var(--font-size-xs);
            }

            .keybind-input {
                width: 140px;
                text-align: center;
                font-family: var(--font-mono);
                font-size: var(--font-size-xs);
            }

            .danger-button {
                border: 1px solid var(--danger);
                color: var(--danger);
                background: transparent;
                border-radius: var(--radius-sm);
                padding: 9px 12px;
                font-size: var(--font-size-sm);
                cursor: pointer;
                transition: background var(--transition);
            }

            .danger-button:hover {
                background: rgba(241, 76, 76, 0.11);
            }

            .danger-button:disabled {
                opacity: 0.5;
                cursor: not-allowed;
            }

            .status {
                margin-top: var(--space-sm);
                padding: var(--space-sm);
                border-radius: var(--radius-sm);
                border: 1px solid var(--border);
                font-size: var(--font-size-xs);
            }

            .status.success {
                border-color: var(--success);
                color: var(--success);
            }

            .status.error {
                border-color: var(--danger);
                color: var(--danger);
            }
        `,
        css`
            .toggle-row {
                padding: 12px 16px;
                background: var(--bg-app);
            }
            .toggle-input {
                accent-color: var(--brand-action);
                width: 16px;
                height: 16px;
            }
            .slider-input {
                background: var(--border);
                box-shadow: inset 0 1px 2px #0001;
            }
            .slider-input::-webkit-slider-thumb {
                background: var(--neutral-ffffff, #ffffff);
                border: 1px solid var(--neutral-d6d6d6, #d6d6d6);
                box-shadow: 0 2px 4px #0002;
                width: 18px;
                height: 18px;
            }
            .keybind-row {
                padding: 12px;
                gap: 16px;
            }
            .warning-callout {
                border-radius: 8px;
                padding: 12px 16px;
            }
            .danger-surface {
                border-color: color-mix(in srgb, var(--danger) 30%, var(--border));
            }
        `,
        brandStyles,
        css`
            .unified-wrap {
                display: grid;
                grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
                align-items: start;
                min-height: 0;
                gap: 24px;
            }
            .keybind-row.recording {
                background: var(--neutral-f1efff, #f1efff);
                border-radius: 9px;
                outline: 2px solid var(--accent);
            }
            .recording-hint-wrap {
                display: grid;
                grid-template-rows: 0fr;
                opacity: 0;
                transition:
                    grid-template-rows 180ms ease,
                    opacity 180ms ease;
            }
            .recording .recording-hint-wrap {
                grid-template-rows: 1fr;
                opacity: 1;
            }
            .recording-hint-clip {
                min-height: 0;
                overflow: hidden;
            }
            .recording-hint {
                display: block;
                color: var(--accent);
                font-size: 11px;
                padding-top: 5px;
            }
            @media (prefers-reduced-motion: reduce) {
                .recording-hint-wrap {
                    transition: none;
                }
            }
            .keybind-row.recording .keybind-input {
                border-color: var(--accent);
                background: var(--neutral-ffffff, #ffffff);
            }
            .delete-data-dialog {
                width: min(480px, calc(100% - 32px));
                max-height: calc(100% - 32px);
                overflow: auto;
                padding: 28px;
                border: 1px solid var(--neutral-d7d5e4, #d7d5e4);
                border-radius: 18px;
                background: linear-gradient(var(--neutral-ffffff, #ffffff), var(--neutral-fafafa, #fafafa));
                color: var(--neutral-171717, #171717);
                box-shadow: 0 20px 60px #0003;
                -webkit-app-region: no-drag;
            }
            .delete-data-dialog::backdrop {
                background: #17172566;
            }
            .delete-data-dialog h2 {
                margin: 0 0 16px;
                font-size: 22px;
                font-weight: 500;
            }
            .delete-data-dialog p {
                margin: 0 0 24px;
                font-size: 14px;
                line-height: 1.6;
                color: var(--neutral-666666, #666666);
            }
            .delete-data-actions {
                display: flex;
                justify-content: space-between;
                gap: 16px;
            }
            .account-settings {
                grid-column: 1 / -1;
            }
            .account-row {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 16px;
                flex-wrap: wrap;
            }
            .account-email {
                color: var(--text-muted);
                font-size: var(--font-size-sm);
                overflow-wrap: anywhere;
            }
            .settings-column {
                display: flex;
                flex-direction: column;
                gap: 24px;
                min-width: 0;
            }
            .keybind-input {
                flex-shrink: 0;
            }
            @media (max-width: 900px) {
                .unified-wrap {
                    grid-template-columns: minmax(0, 1fr);
                }
            }
        `,
    ];

    static properties = {
        _recordingAction: { state: true },
        _shortcutConflict: { state: true },
        _shortcutSaving: { state: true },
        _shortcutError: { state: true },
        onLogin: { type: Function },
        onExternalLink: { type: Function },
        _accountUser: { state: true },
        _accountBilling: { state: true },
        _dashboardUrl: { state: true },
        _accountLoading: { state: true },
        _accountBusy: { state: true },
        _accountError: { state: true },
        selectedProfile: { type: String },
        selectedLanguage: { type: String },
        selectedImageQuality: { type: String },
        theme: { type: String },
        layoutMode: { type: String },
        keybinds: { type: Object },
        googleSearchEnabled: { type: Boolean },
        backgroundTransparency: { type: Number },
        fontSize: { type: Number },
        onProfileChange: { type: Function },
        onLanguageChange: { type: Function },
        onImageQualityChange: { type: Function },
        onLayoutModeChange: { type: Function },
        isClearing: { type: Boolean },
        clearStatusMessage: { type: String },
        clearStatusType: { type: String },
    };

    constructor() {
        super();
        this._accountUser = null;
        this._accountBilling = null;
        this._dashboardUrl = DEFAULT_DASHBOARD_URL;
        this._accountLoading = true;
        this._accountBusy = false;
        this._accountError = '';
        this._loadAccount();
        this.selectedProfile = 'interview';
        this.selectedLanguage = 'en-US';
        this.selectedImageQuality = 'medium';
        this.theme = 'dark';
        this.layoutMode = 'normal';
        this.keybinds = this.getDefaultKeybinds();
        this.onProfileChange = () => {};
        this.onLanguageChange = () => {};
        this.onImageQualityChange = () => {};
        this.onLayoutModeChange = () => {};
        this.googleSearchEnabled = true;
        this.isClearing = false;
        this.clearStatusMessage = '';
        this.clearStatusType = '';
        this.backgroundTransparency = 0.95;
        this.fontSize = 20;
        this.audioMode = 'speaker_only';
        this.customPrompt = '';
        this._loadFromStorage();
    }

    async _loadAccount() {
        try {
            const result = await window.cheatingDaddy.auth.status();
            this._accountUser = result.user;
            this._accountBilling = result.billing || null;
            if (result.dashboardUrl) this._dashboardUrl = result.dashboardUrl;
            if (result.user) await cheatingDaddy.storage.updatePreference('lastOpenedLocal', false);
        } catch (error) {
            this._accountError = error.message || 'Could not check your login. Please try again.';
        } finally {
            this._accountLoading = false;
        }
    }

    async _logout() {
        if (this._accountBusy) return;
        this._accountBusy = true;
        this._accountError = '';
        try {
            await window.cheatingDaddy.auth.logout();
        } catch (error) {
            this._accountError = error.message || 'Could not complete logout. Please try again.';
        } finally {
            // The auth service always clears the local session, even when offline.
            this._accountUser = null;
            this._accountBilling = null;
            this._accountBusy = false;
        }
    }

    renderAccountSection() {
        const plan = this._accountUser ? getPlanPresentation(this._accountBilling) : null;
        return html`
            <section class="surface account-settings">
                <div class="account-row">
                    <div>
                        <div class="surface-title">Account settings</div>
                        <div class="account-email">
                            ${this._accountLoading ? 'Checking login…' : this._accountUser?.email || 'Log in to Optimus Cloud'}
                        </div>
                        ${plan ? html`<div class="account-email">${plan.badge} · ${plan.detail}</div>` : ''}
                    </div>
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                        ${
                            this._accountUser
                                ? html`
                                      <button class="reset-button" type="button" @click=${() => this.onExternalLink?.(this._dashboardUrl)}>
                                          ${plan?.actionLabel || 'Open Dashboard'}
                                      </button>
                                  `
                                : ''
                        }
                        <button
                            class="reset-button"
                            ?disabled=${this._accountLoading || this._accountBusy}
                            @click=${() => (this._accountUser ? this._logout() : this.onLogin?.())}
                        >
                            ${this._accountBusy ? 'Logging out…' : this._accountUser ? 'Log out' : 'Log in'}
                        </button>
                    </div>
                </div>
                ${this._accountError ? html`<div class="status error" role="alert">${this._accountError}</div>` : ''}
            </section>
        `;
    }

    async _loadFromStorage() {
        try {
            const [prefs, keybinds] = await Promise.all([cheatingDaddy.storage.getPreferences(), cheatingDaddy.storage.getKeybinds()]);
            this.theme = prefs.theme === 'light' ? 'light' : 'dark';
            this.googleSearchEnabled = prefs.googleSearchEnabled ?? true;
            this.backgroundTransparency = prefs.backgroundTransparency ?? 0.95;
            this.fontSize = Number.isFinite(Number(prefs.fontSize)) ? Number(prefs.fontSize) : 20;
            this.audioMode = prefs.audioMode ?? 'speaker_only';
            this.customPrompt = prefs.customPrompt ?? '';
            if (keybinds) {
                this.keybinds = { ...this.getDefaultKeybinds(), ...keybinds };
            }
            this.updateBackgroundAppearance();
            this.updateFontSize();
            this.requestUpdate();
        } catch (error) {
            console.error('Error loading settings:', error);
        }
    }

    getProfiles() {
        return [
            { value: 'interview', name: 'Job Interview' },
            { value: 'sales', name: 'Sales Call' },
            { value: 'meeting', name: 'Business Meeting' },
            { value: 'presentation', name: 'Presentation' },
            { value: 'negotiation', name: 'Negotiation' },
            { value: 'exam', name: 'Exam Assistant' },
        ];
    }

    getLanguages() {
        return [
            { value: 'en-US', name: 'English (US)' },
            { value: 'en-GB', name: 'English (UK)' },
            { value: 'en-AU', name: 'English (Australia)' },
            { value: 'en-IN', name: 'English (India)' },
            { value: 'de-DE', name: 'German (Germany)' },
            { value: 'es-US', name: 'Spanish (US)' },
            { value: 'es-ES', name: 'Spanish (Spain)' },
            { value: 'fr-FR', name: 'French (France)' },
            { value: 'fr-CA', name: 'French (Canada)' },
            { value: 'hi-IN', name: 'Hindi (India)' },
            { value: 'pt-BR', name: 'Portuguese (Brazil)' },
            { value: 'ar-XA', name: 'Arabic (Generic)' },
            { value: 'id-ID', name: 'Indonesian (Indonesia)' },
            { value: 'it-IT', name: 'Italian (Italy)' },
            { value: 'ja-JP', name: 'Japanese (Japan)' },
            { value: 'tr-TR', name: 'Turkish (Turkey)' },
            { value: 'vi-VN', name: 'Vietnamese (Vietnam)' },
            { value: 'bn-IN', name: 'Bengali (India)' },
            { value: 'gu-IN', name: 'Gujarati (India)' },
            { value: 'kn-IN', name: 'Kannada (India)' },
            { value: 'ml-IN', name: 'Malayalam (India)' },
            { value: 'mr-IN', name: 'Marathi (India)' },
            { value: 'ta-IN', name: 'Tamil (India)' },
            { value: 'te-IN', name: 'Telugu (India)' },
            { value: 'nl-NL', name: 'Dutch (Netherlands)' },
            { value: 'ko-KR', name: 'Korean (South Korea)' },
            { value: 'cmn-CN', name: 'Mandarin Chinese (China)' },
            { value: 'pl-PL', name: 'Polish (Poland)' },
            { value: 'ru-RU', name: 'Russian (Russia)' },
            { value: 'th-TH', name: 'Thai (Thailand)' },
        ];
    }

    getDefaultKeybinds() {
        const isMac = cheatingDaddy.isMacOS || navigator.platform.includes('Mac');
        return {
            moveUp: isMac ? 'Alt+Up' : 'Ctrl+Up',
            moveDown: isMac ? 'Alt+Down' : 'Ctrl+Down',
            moveLeft: isMac ? 'Alt+Left' : 'Ctrl+Left',
            moveRight: isMac ? 'Alt+Right' : 'Ctrl+Right',
            toggleVisibility: isMac ? 'Cmd+\\' : 'Ctrl+\\',
            toggleClickThrough: isMac ? 'Cmd+M' : 'Ctrl+M',
            nextStep: isMac ? 'Cmd+Enter' : 'Ctrl+Enter',
            previousResponse: isMac ? 'Cmd+[' : 'Ctrl+[',
            nextResponse: isMac ? 'Cmd+]' : 'Ctrl+]',
            scrollUp: isMac ? 'Cmd+Shift+Up' : 'Ctrl+Shift+Up',
            scrollDown: isMac ? 'Cmd+Shift+Down' : 'Ctrl+Shift+Down',
            emergencyErase: isMac ? 'Cmd+Shift+E' : 'Ctrl+Shift+E',
            freeTyping: isMac ? 'Cmd+Shift+Space' : 'Ctrl+Shift+Space',
        };
    }

    getKeybindActions() {
        return [
            { key: 'moveUp', name: 'Move Window Up', description: 'Move the app window up' },
            { key: 'moveDown', name: 'Move Window Down', description: 'Move the app window down' },
            { key: 'moveLeft', name: 'Move Window Left', description: 'Move the app window left' },
            { key: 'moveRight', name: 'Move Window Right', description: 'Move the app window right' },
            { key: 'toggleVisibility', name: 'Toggle Visibility', description: 'Show or hide the app window' },
            { key: 'toggleClickThrough', name: 'Toggle Click-through', description: 'Enable or disable click-through mode' },
            { key: 'nextStep', name: 'Ask Next Step', description: 'Take screenshot and ask for next step' },
            { key: 'previousResponse', name: 'Previous Response', description: 'Move to previous AI response', liveOnly: true },
            { key: 'nextResponse', name: 'Next Response', description: 'Move to next AI response', liveOnly: true },
            { key: 'scrollUp', name: 'Scroll Response Up', description: 'Scroll response content upward', liveOnly: true },
            { key: 'scrollDown', name: 'Scroll Response Down', description: 'Scroll response content downward', liveOnly: true },
            {
                key: 'freeTyping',
                name: 'Focus-Free Typing',
                description: 'Type into the input without leaving your current app',
                liveOnly: true,
            },
            { key: 'emergencyErase', name: 'Hide Window to Background', description: 'Hide the window without stopping the session' },
        ];
    }

    async saveKeybinds() {
        await cheatingDaddy.storage.setKeybinds(this.keybinds);
        if (window.require) {
            const { ipcRenderer } = window.require('electron');
            ipcRenderer.send('update-keybinds', this.keybinds);
        }
    }

    handleProfileSelect(e) {
        this.selectedProfile = e.target.value;
        this.onProfileChange(this.selectedProfile);
    }

    handleLanguageSelect(e) {
        this.selectedLanguage = e.target.value;
        this.onLanguageChange(this.selectedLanguage);
    }

    handleImageQualitySelect(e) {
        this.selectedImageQuality = e.target.value;
        this.onImageQualityChange(this.selectedImageQuality);
    }

    handleLayoutModeSelect(e) {
        this.layoutMode = e.target.value;
        this.onLayoutModeChange(this.layoutMode);
    }

    async handleCustomPromptInput(e) {
        this.customPrompt = e.target.value;
        await cheatingDaddy.storage.updatePreference('customPrompt', this.customPrompt);
    }

    async handleAudioModeSelect(e) {
        this.audioMode = e.target.value;
        await cheatingDaddy.storage.updatePreference('audioMode', this.audioMode);
        this.requestUpdate();
    }

    async handleGoogleSearchChange(e) {
        this.googleSearchEnabled = e.target.checked;
        await cheatingDaddy.storage.updatePreference('googleSearchEnabled', this.googleSearchEnabled);
        if (window.require) {
            try {
                const { ipcRenderer } = window.require('electron');
                await ipcRenderer.invoke('update-google-search-setting', this.googleSearchEnabled);
            } catch (error) {
                console.error('Failed to notify main process:', error);
            }
        }
        this.requestUpdate();
    }

    async handleBackgroundTransparencyChange(e) {
        this.backgroundTransparency = parseFloat(e.target.value);
        await cheatingDaddy.storage.updatePreference('backgroundTransparency', this.backgroundTransparency);
        this.updateBackgroundAppearance();
        this.requestUpdate();
    }

    updateBackgroundAppearance() {
        cheatingDaddy.appearance.applyTransparency(this.backgroundTransparency);
    }

    async handleFontSizeChange(e) {
        this.fontSize = parseInt(e.target.value, 10);
        await cheatingDaddy.storage.updatePreference('fontSize', this.fontSize);
        this.updateFontSize();
        this.requestUpdate();
    }

    updateFontSize() {
        document.documentElement.style.setProperty('--response-font-size', `${this.fontSize}px`);
    }

    connectedCallback() {
        super.connectedCallback();
        this._cancelRecordingOnBlur = () => this.finishShortcutRecording();
        window.addEventListener('blur', this._cancelRecordingOnBlur);
    }

    disconnectedCallback() {
        this.finishShortcutRecording();
        window.removeEventListener('blur', this._cancelRecordingOnBlur);
        super.disconnectedCallback();
    }

    finishShortcutRecording() {
        if (!this._recordingAction) return;
        this._recordingAction = null;
        this._shortcutConflict = null;
        this.shadowRoot.querySelector('.shortcut-conflict-dialog')?.close();
        window.require('electron').ipcRenderer.sendSync('shortcut-recording', false);
        this.shadowRoot.activeElement?.blur();
    }

    handleKeybindFocus(e) {
        if (this._shortcutSaving) return;
        const suspended = window.require('electron').ipcRenderer.sendSync('shortcut-recording', true);
        if (!suspended) {
            e.target.blur();
            return;
        }
        this._recordingAction = e.target.dataset.action;
        this._shortcutError = '';
    }

    async commitShortcut(action, value, conflicts = []) {
        if (this._shortcutSaving) return;
        this._shortcutSaving = true;
        const next = { ...this.keybinds, [action]: value };
        for (const key of conflicts) next[key] = '';
        try {
            const result = await cheatingDaddy.storage.setKeybinds(next);
            if (!result?.success) throw new Error('Could not save shortcut');
            this.keybinds = next;
            window.require('electron').ipcRenderer.send('update-keybinds', next);
            this.finishShortcutRecording();
        } catch {
            this._shortcutError = 'Could not save the shortcut. Please try again.';
        } finally {
            this._shortcutSaving = false;
        }
    }

    async selectShortcut(action, value) {
        // Every shortcut is off while recording, so this only fails for keys Electron rejects or another app holds.
        const check = await window.require('electron').ipcRenderer.invoke('shortcut-check', value);
        if (!check?.ok || this._recordingAction !== action) {
            if (this._recordingAction === action) this._shortcutError = `${value} can't be used. Another app may be using it.`;
            return;
        }
        this._shortcutError = '';
        const normalize = shortcut => shortcut.toLowerCase().split('+').sort().join('+');
        const conflicts = Object.entries(this.keybinds)
            .filter(([key, shortcut]) => key !== action && shortcut && normalize(shortcut) === normalize(value))
            .map(([key]) => key);
        if (conflicts.length) {
            this._shortcutConflict = { action, value, conflicts };
            await this.updateComplete;
            this.shadowRoot.querySelector('.shortcut-conflict-dialog').showModal();
        } else await this.commitShortcut(action, value);
    }

    handleKeybindInput(e) {
        e.preventDefault();
        e.stopPropagation();
        if (!this._recordingAction || this._shortcutSaving || e.repeat) return;
        if (e.key === 'Escape') {
            this.finishShortcutRecording();
            return;
        }
        if (e.key === 'Tab') {
            this.finishShortcutRecording();
            return;
        }
        const modifiers = [];
        if (e.ctrlKey) modifiers.push('Ctrl');
        if (e.metaKey) modifiers.push('Cmd');
        if (e.altKey) modifiers.push('Alt');
        if (e.shiftKey) modifiers.push('Shift');
        if (['Control', 'Meta', 'Alt', 'Shift'].includes(e.key)) return;
        const mainKey = shortcutKey(e);
        if (!mainKey) {
            this._shortcutError = "That key can't be used in a shortcut.";
            return;
        }

        const action = e.target.dataset.action;
        const keybind = [...modifiers, mainKey].join('+');
        void this.selectShortcut(action, keybind);
    }

    async resetKeybinds() {
        this.keybinds = this.getDefaultKeybinds();
        await cheatingDaddy.storage.setKeybinds(null);
        if (window.require) {
            const { ipcRenderer } = window.require('electron');
            ipcRenderer.send('update-keybinds', this.keybinds);
        }
        this.requestUpdate();
    }

    async clearLocalData() {
        if (this.isClearing) return;
        this.isClearing = true;
        this.clearStatusMessage = '';
        this.clearStatusType = '';
        this.requestUpdate();
        try {
            await cheatingDaddy.storage.clearAll();
            this.clearStatusMessage = 'Successfully cleared all local data';
            this.clearStatusType = 'success';
            this.requestUpdate();
            setTimeout(() => {
                this.clearStatusMessage = 'Closing application...';
                this.requestUpdate();
                setTimeout(async () => {
                    if (window.require) {
                        const { ipcRenderer } = window.require('electron');
                        await ipcRenderer.invoke('quit-application');
                    }
                }, 1000);
            }, 2000);
        } catch (error) {
            console.error('Error clearing data:', error);
            this.clearStatusMessage = `Error clearing data: ${error.message}`;
            this.clearStatusType = 'error';
        } finally {
            this.isClearing = false;
            this.requestUpdate();
        }
    }

    renderAudioSection() {
        return html`
            <section class="surface">
                <div class="surface-title">Audio Input</div>
                <div class="form-grid">
                    <div class="form-group">
                        <label class="form-label">Audio Mode</label>
                        <select class="control" .value=${this.audioMode} @change=${this.handleAudioModeSelect}>
                            <option value="speaker_only">Speaker Only (Interviewer)</option>
                            <option value="mic_only">Microphone Only (Me)</option>
                            <option value="both">Both Speaker and Microphone</option>
                        </select>
                    </div>
                    ${
                        this.audioMode !== 'speaker_only'
                            ? html`
                                  <div class="warning-callout">May cause unexpected behavior. Only change this if you know what you're doing.</div>
                              `
                            : ''
                    }
                    <div class="form-group">
                        <label class="form-label">Image Quality</label>
                        <select class="control" .value=${this.selectedImageQuality} @change=${this.handleImageQualitySelect}>
                            <option value="high">High Quality</option>
                            <option value="medium">Medium Quality</option>
                            <option value="low">Low Quality</option>
                        </select>
                    </div>
                </div>
            </section>
        `;
    }

    renderLanguageSection() {
        return html`
            <section class="surface">
                <div class="surface-title">Language</div>
                <div class="form-grid">
                    <div class="form-group">
                        <label class="form-label">Speech Language</label>
                        <select class="control" .value=${this.selectedLanguage} @change=${this.handleLanguageSelect}>
                            ${this.getLanguages().map(language => html`<option value=${language.value}>${language.name}</option>`)}
                        </select>
                    </div>
                </div>
            </section>
        `;
    }

    renderAppearanceSection() {
        return html`
            <section class="surface">
                <div class="surface-title">Appearance</div>
                <div class="form-grid">
                    <div class="form-group">
                        <label class="form-label" for="theme-choice">Theme</label>
                        <select
                            id="theme-choice"
                            class="control"
                            .value=${this.theme}
                            @change=${async event => {
                                const theme = event.target.value === 'light' ? 'light' : 'dark';
                                const result = await cheatingDaddy.storage.updatePreference('theme', theme);
                                if (result.success) {
                                    this.theme = theme;
                                    cheatingDaddy.appearance.applyTheme(theme);
                                } else event.target.value = this.theme;
                            }}
                        >
                            <option value="light">Light</option>
                            <option value="dark">Dark</option>
                        </select>
                    </div>
                    <div class="form-group slider-wrap">
                        <div class="slider-header">
                            <label class="form-label">Background Transparency</label>
                            <span class="slider-value">${Math.round(this.backgroundTransparency * 100)}%</span>
                        </div>
                        <input
                            class="slider-input"
                            type="range"
                            min="0"
                            max="1"
                            step="0.01"
                            .value=${this.backgroundTransparency}
                            @input=${this.handleBackgroundTransparencyChange}
                        />
                    </div>
                    <div class="form-group slider-wrap">
                        <div class="slider-header">
                            <label class="form-label">Response Font Size</label>
                            <span class="slider-value">${this.fontSize}px</span>
                        </div>
                        <input
                            class="slider-input"
                            type="range"
                            min="12"
                            max="32"
                            step="1"
                            .value=${this.fontSize}
                            @input=${this.handleFontSizeChange}
                        />
                    </div>
                </div>
            </section>
        `;
    }

    renderKeyboardSection() {
        return html`
            <section class="surface">
                <div class="surface-title">Keyboard Shortcuts</div>
                ${this.getKeybindActions().map(
                    action => html`
                        <div class="keybind-row ${this._recordingAction === action.key ? 'recording' : ''}">
                            <span class="keybind-name"
                                >${action.name}${action.liveOnly ? html` <span class="keybind-note">(works only during a live session)</span>` : ''}
                                <span class="recording-hint-wrap" aria-hidden=${this._recordingAction !== action.key}>
                                    <span class="recording-hint-clip"
                                        ><small class="recording-hint">Recording — press a shortcut. Esc to cancel.</small></span
                                    >
                                </span>
                            </span>
                            <input
                                type="text"
                                class="control keybind-input"
                                .value=${this._recordingAction === action.key ? '' : this.keybinds[action.key] || ''}
                                placeholder=${this._recordingAction === action.key ? 'Press shortcut…' : 'Not assigned'}
                                aria-label=${`Shortcut for ${action.name}`}
                                ?disabled=${this._shortcutSaving}
                                data-action=${action.key}
                                @keydown=${this.handleKeybindInput}
                                @focus=${this.handleKeybindFocus}
                                @blur=${() => {
                                    if (!this._shortcutConflict && !this._shortcutSaving) this.finishShortcutRecording();
                                }}
                                readonly
                            />
                        </div>
                    `
                )}
                ${this._shortcutError ? html`<p role="alert">${this._shortcutError}</p>` : ''}
                <div style="margin-top: var(--space-sm);">
                    <button class="reset-button" ?disabled=${this._shortcutSaving} @click=${this.resetKeybinds}>Reset to defaults</button>
                </div>
            </section>
        `;
    }

    renderPrivacySection() {
        return html`
            <section class="surface danger-surface">
                <div class="surface-title danger">Privacy and Data</div>
                <div style="display:flex;gap:var(--space-sm);flex-wrap:wrap;">
                    <button
                        class="danger-button"
                        @click=${() => this.shadowRoot.querySelector('#delete-data-dialog').showModal()}
                        ?disabled=${this.isClearing}
                    >
                        ${this.isClearing ? 'Clearing...' : 'Delete all data'}
                    </button>
                </div>
                ${
                    this.clearStatusMessage
                        ? html` <div class="status ${this.clearStatusType === 'success' ? 'success' : 'error'}">${this.clearStatusMessage}</div> `
                        : ''
                }
            </section>
        `;
    }

    render() {
        return html`
            <div class="unified-page">
                <div class="unified-wrap">
                    ${this.renderAccountSection()}
                    <div class="settings-column">${this.renderAudioSection()} ${this.renderLanguageSection()} ${this.renderAppearanceSection()}</div>
                    <div class="settings-column">${this.renderKeyboardSection()} ${this.renderPrivacySection()}</div>
                </div>
            </div>
            <dialog
                class="delete-data-dialog shortcut-conflict-dialog"
                aria-labelledby="shortcut-conflict-title"
                @cancel=${event => {
                    event.preventDefault();
                    if (!this._shortcutSaving) this.finishShortcutRecording();
                }}
            >
                <h2 id="shortcut-conflict-title">Reassign shortcut?</h2>
                <p>
                    ${this._shortcutConflict?.value} is already assigned to
                    ${this._shortcutConflict?.conflicts.map(key => this.getKeybindActions().find(action => action.key === key)?.name || key).join(', ')}.
                    Use it for ${this.getKeybindActions().find(action => action.key === this._shortcutConflict?.action)?.name} instead? The previous
                    assignment will be cleared.
                </p>
                <div class="delete-data-actions">
                    <button type="button" autofocus ?disabled=${this._shortcutSaving} @click=${() => this.finishShortcutRecording()}>Cancel</button>
                    <button
                        class="btn-primary"
                        type="button"
                        ?disabled=${this._shortcutSaving}
                        @click=${() => {
                            const { action, value, conflicts } = this._shortcutConflict;
                            return this.commitShortcut(action, value, conflicts);
                        }}
                    >
                        Confirm
                    </button>
                </div>
                ${this._shortcutError ? html`<p role="alert">${this._shortcutError}</p>` : ''}
            </dialog>
            <dialog id="delete-data-dialog" class="delete-data-dialog" aria-labelledby="delete-data-title" aria-describedby="delete-data-description">
                <h2 id="delete-data-title">Delete all data?</h2>
                <p id="delete-data-description">
                    All your local data will be deleted and you will be logged out. The app will close after deletion. This cannot be undone.
                </p>
                <div class="delete-data-actions">
                    <button type="button" autofocus @click=${() => this.shadowRoot.querySelector('#delete-data-dialog').close()}>Cancel</button>
                    <button
                        class="danger-button"
                        type="button"
                        @click=${() => {
                            this.shadowRoot.querySelector('#delete-data-dialog').close();
                            return this.clearLocalData();
                        }}
                    >
                        Confirm
                    </button>
                </div>
            </dialog>
        `;
    }
}

customElements.define('customize-view', CustomizeView);
