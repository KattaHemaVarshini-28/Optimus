import { brandStyles } from '../brandStyles.js';
import { html, css, LitElement } from '../../assets/lit-core-2.7.4.min.js';

export class PermissionGate extends LitElement {
    static properties = { missing: { state: true }, error: { state: true }, busy: { state: true } };
    static styles = [
        brandStyles,
        css`
            dialog {
                width: min(440px, calc(100vw - 32px));
                max-height: calc(100vh - 32px);
                overflow: auto;
                box-sizing: border-box;
                padding: 28px;
                border: 1px solid var(--neutral-d7d5e4, #d7d5e4);
                border-radius: 18px;
                background: linear-gradient(var(--neutral-ffffff, #fff), var(--neutral-fafafa, #fafafa));
                box-shadow: 0 20px 60px #0003;
                -webkit-app-region: no-drag;
                color: var(--text-primary, #171717);
                font: 14px/1.5 var(--font, sans-serif);
            }
            dialog::backdrop {
                background: #17172566;
            }
            h2 {
                margin: 0 0 8px;
                font-size: 22px;
                font-weight: 500;
            }
            p {
                margin: 20px 0 28px;
                color: var(--neutral-666666, #666);
            }
            .permission {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 16px;
                margin-top: 16px;
            }
            .note {
                margin: 16px 0 0;
                font-size: 12px;
            }
            .error {
                margin-top: 16px;
            }
        `,
    ];
    constructor() {
        super();
        this.missing = [];
        this.error = '';
        this.busy = false;
        this.checked = false;
        this.focusCheck = () => this.check();
    }
    get blocked() {
        return !this.checked || !!this.error || this.missing.length > 0;
    }
    invoke(action) {
        return window.require('electron').ipcRenderer.invoke('onboarding:' + action);
    }
    connectedCallback() {
        super.connectedCallback();
        window.addEventListener('focus', this.focusCheck);
        this.check();
        this.timer = setInterval(() => {
            if (this.blocked && !document.hidden && !this.busy) this.check();
        }, 2500);
    }
    disconnectedCallback() {
        super.disconnectedCallback();
        window.removeEventListener('focus', this.focusCheck);
        clearInterval(this.timer);
        this.renderRoot.querySelector('dialog')?.close();
    }
    async check() {
        if (this.checking) return this.checking;
        this.checking = (async () => {
            try {
                const status = await this.invoke('status');
                // Some platforms cannot report screen permission without opening a chooser.
                // Only macOS exposes a reliable passive status for both permissions.
                this.missing = ['microphone', 'screen'].filter(key =>
                    status.mac ? status[key] !== 'granted' : ['denied', 'restricted'].includes(status[key])
                );
                this.error = '';
                this.checked = true;
            } catch {
                this.error = 'Could not check recording permissions. Please try again.';
            }
            await this.updateComplete;
            if (!this.isConnected) return;
            const dialog = this.renderRoot.querySelector('dialog');
            if (this.blocked && !dialog.open) dialog.showModal();
            else if (!this.blocked && dialog.open) dialog.close();
        })();
        try {
            await this.checking;
        } finally {
            this.checking = null;
        }
    }
    async enable(permission) {
        if (this.busy) return;
        this.busy = true;
        try {
            await this.invoke(permission === 'screen' ? 'screen-access' : 'microphone');
            await this.check();
        } catch {
            this.error = 'Could not open permission settings. Please try again.';
        } finally {
            this.busy = false;
        }
    }
    render() {
        return html`<dialog aria-labelledby="permissions-title" @cancel=${event => event.preventDefault()}>
            <h2 id="permissions-title">Recording access required</h2>
            <p>Enable the missing permissions to continue.</p>
            ${this.missing.map(permission => html`<div class="permission"><span>${permission === 'microphone' ? 'Microphone' : 'Screen recording'}</span><button class="btn-primary" ?disabled=${this.busy} @click=${() => this.enable(permission)}>Enable</button></div>`)}
            ${this.missing.length ? html`<p class="note">Access is checked automatically. Restart the app if System Settings asks you to.</p>` : ''}
            ${this.error ? html`<div class="error" role="alert">${this.error} <button ?disabled=${this.busy} @click=${() => this.check()}>Check again</button></div>` : ''}
        </dialog>`;
    }
}
customElements.define('permission-gate', PermissionGate);
