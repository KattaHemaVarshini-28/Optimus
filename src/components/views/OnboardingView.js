import confetti from '../../../node_modules/canvas-confetti/dist/confetti.module.mjs';
import { brandStyles } from '../brandStyles.js';
import { html, css, LitElement } from '../../assets/lit-core-2.7.4.min.js';

export class OnboardingView extends LitElement {
    static properties = {
        onComplete: { type: Function },
        onClose: { type: Function },
        step: { state: true },
        loading: { state: true },
        checking: { state: true },
        busy: { state: true },
        error: { state: true },
        email: { state: true },
        code: { state: true },
        codeSent: { state: true },
        user: { state: true },
        permissions: { state: true },
        audioReady: { state: true },
        screenRequested: { state: true },
        cooldown: { state: true },
    };
    static styles = [
        brandStyles,
        css`
            :host {
                display: flex;
                flex-direction: column;
                height: 100%;
                background: var(--neutral-ffffff, #ffffff);
                color: var(--neutral-171717, #171717);
                font:
                    14px/1.6 Geist,
                    Arial,
                    sans-serif;
            }
            * {
                box-sizing: border-box;
            }
            header {
                position: relative;
                flex-shrink: 0;
                -webkit-app-region: drag;
                display: flex;
                justify-content: center;
                padding: 24px 72px 0;
            }
            header button.onboarding-close {
                position: absolute;
                top: 8px;
                right: 16px;
                -webkit-app-region: no-drag;
                width: 32px;
                height: 32px;
                padding: 0;
                border: 0;
                border-radius: 0;
                background: none;
                box-shadow: none;
                text-shadow: none;
                color: var(--neutral-666666, #666666);
                transition: none;
            }
            header button.onboarding-close:hover:not(:disabled),
            header button.onboarding-close:active:not(:disabled) {
                filter: none;
            }
            .onboarding-close svg {
                width: 18px;
                height: 18px;
            }
            main {
                flex: 1;
                min-height: 0;
                overflow: auto;
                display: flex;
                padding: 24px;
                align-items: safe center;
                justify-content: center;
            }
            .panel {
                width: 100%;
                max-width: 560px;
                padding-bottom: 24px;
            }
            h1 {
                font:
                    400 40px/1.12 'Geist Pixel',
                    Geist,
                    sans-serif;
                letter-spacing: -0.04em;
                margin: 24px 0 14px;
            }
            p {
                color: var(--neutral-666666, #666666);
                margin: 0 0 24px;
            }
            .onboarding-heading {
                width: 100%;
                max-width: 360px;
                text-align: center;
            }
            .wordmark {
                font: 28px Bangers;
                color: var(--neutral-171717, #171717);
                margin-bottom: 0;
            }
            progress {
                appearance: none;
                width: 100%;
                height: 10px;
                border: 1px solid var(--neutral-d2d0dc, #d2d0dc);
                border-radius: 99px;
                overflow: hidden;
                background: var(--neutral-ecebf1, #ecebf1);
                margin-top: 12px;
            }
            progress::-webkit-progress-bar {
                background: linear-gradient(var(--neutral-dfdee7, #dfdee7), var(--neutral-f1f0f5, #f1f0f5));
                box-shadow: inset 0 1px 3px #1717170c;
            }
            progress::-webkit-progress-value {
                background: linear-gradient(90deg, #0d32ad, #3569f7);
                border-radius: 99px;
            }
            :host-context([data-theme='dark']) progress::-webkit-progress-value {
                background: linear-gradient(90deg, #c4dc00, #e4ff00);
            }
            button,
            input {
                font: inherit;
            }
            button {
                cursor: pointer;
            }
            .button {
                display: inline-flex;
                align-items: center;
                justify-content: center;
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
            }
            button.button.primary {
                color: #ffffff;
                border: 1px solid #0c2c99;
                font-weight: 700;
                text-shadow: 0 -1px 1px rgba(6, 21, 88, 0.45);
                background: linear-gradient(180deg, #3569f7 0%, #1648e5 54%, #0d32ad 100%);
                box-shadow:
                    inset 0 1px 0 rgba(255, 255, 255, 0.42),
                    0 6px 20px -4px rgba(22, 72, 229, 0.52);
            }
            :host-context([data-theme='dark']) button.button.primary {
                color: #03050a;
                border: 0;
                text-shadow: none;
                background: linear-gradient(180deg, #f7ff5c 0%, #e4ff00 54%, #c4dc00 100%);
                box-shadow:
                    inset 0 1px 0 rgba(255, 255, 255, 0.7),
                    0 0 24px -6px rgba(228, 255, 0, 0.65);
            }
            .button:hover {
                filter: brightness(1.035);
            }
            button.text {
                border: 0;
                background: none;
                box-shadow: none;
                text-shadow: none;
                padding: 6px 0;
                color: var(--neutral-666666, #666666);
                font-size: 12px;
            }
            .text:hover {
                color: var(--accent);
            }
            input {
                display: block;
                width: 100%;
                margin: 8px 0 18px;
                border: 1px solid var(--neutral-cacad3, #cacad3);
                border-radius: 9px;
                padding: 12px;
                font-size: 14px;
                background: linear-gradient(var(--neutral-ededf1, #ededf1), var(--neutral-fafafb, #fafafb) 45%);
                box-shadow:
                    inset 0 2px 4px #1717170e,
                    0 1px #fff;
                color: var(--neutral-171717, #171717);
            }
            label {
                font-size: 13px;
            }
            .actions {
                display: flex;
                align-items: center;
                gap: 18px;
                margin-top: 24px;
                flex-wrap: wrap;
            }
            .actions > .button {
                margin-left: auto;
            }
            .features {
                list-style: none;
                padding: 0;
                margin: 24px 0;
                display: grid;
                gap: 16px;
            }
            .features li {
                display: flex;
                align-items: center;
                gap: 12px;
            }
            .features img {
                width: 24px;
                height: 24px;
                flex-shrink: 0;
            }
            .row {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 16px;
                padding: 18px 0;
                border-bottom: 1px solid var(--neutral-e8e8e8, #e8e8e8);
            }
            .row small {
                display: block;
                color: var(--neutral-666666, #666666);
                font-size: 12px;
            }
            .row .button {
                flex-shrink: 0;
            }
            .notice {
                font-size: 12px;
                margin: 20px 0;
            }
            .error {
                color: #b42318;
                font-size: 13px;
                margin-top: 16px;
            }
            .ready {
                display: inline-flex;
                color: #16a34a;
            }
            .ready svg {
                width: 36px;
                height: 36px;
            }
            canvas {
                position: fixed;
                inset: 0;
                width: 100%;
                height: 100%;
                pointer-events: none;
            }
            button:disabled {
                opacity: 0.5;
            }
            button:focus-visible,
            input:focus-visible {
                outline: 2px solid var(--accent);
                outline-offset: 3px;
            }
        `,
    ];
    constructor() {
        super();
        this.step = 0;
        this.loading = true;
        this.busy = false;
        this.error = '';
        this.email = '';
        this.code = '';
        this.codeSent = false;
        this.user = null;
        this.permissions = {};
        this.checking = false;
        this.audioReady = false;
        this.screenRequested = false;
        this.cooldown = 0;
        this.onComplete = () => {};
        this.onClose = () => {};
        this.focusCheck = () => {
            if (this.step === 1) this.checkPermissions();
        };
    }
    invoke(name) {
        return window.require('electron').ipcRenderer.invoke('onboarding:' + name);
    }
    async connectedCallback() {
        super.connectedCallback();
        window.addEventListener('focus', this.focusCheck);
        this.timer = setInterval(() => {
            if (this.cooldown > 0) this.cooldown--;
            if (this.step === 1 && !document.hidden && !this.busy) this.checkPermissions();
        }, 2500);
        try {
            const config = await cheatingDaddy.storage.getConfig();
            this.step = [0, 1, 2].includes(config.onboardingState?.step) ? config.onboardingState.step : 0;
            this.screenRequested = !!config.onboardingState?.screenRequested;
            try {
                this.user = (await cheatingDaddy.auth.status()).user || null;
            } catch {
                this.error = 'Cloud login is unavailable. You can retry or skip login.';
            }
            // Verify permissions again after any restart; never trust a stored green check.
            if (this.step === 2) this.step = 1;
            if (this.user && this.step === 0) this.step = 1;
            await this.checkPermissions();
        } catch {
            this.error = 'Could not restore setup. Please try again.';
        } finally {
            this.loading = false;
        }
        if (this.step === 1 && this.accessReady) await this.next(2);
    }
    disconnectedCallback() {
        super.disconnectedCallback();
        clearInterval(this.timer);
        this.stopConfetti();
        window.removeEventListener('focus', this.focusCheck);
    }
    async save(step = this.step) {
        await cheatingDaddy.storage.updateConfig('onboardingState', { version: 1, step, screenRequested: this.screenRequested });
    }
    async next(step) {
        if (step === 0 && this.user) step = 1;
        this.error = '';
        await this.save(step);
        if (step !== 2) this.stopConfetti();
        this.step = step;
        if (step === 1) {
            this.loading = true;
            try {
                await this.checkPermissions();
            } finally {
                this.loading = false;
            }
            if (this.accessReady) return this.next(2);
        }
        if (step === 2) {
            await this.updateComplete;
            this.celebrate();
        }
    }
    get accessReady() {
        return this.permissions.microphone === 'granted' && this.permissions.screen === 'granted' && this.audioReady;
    }
    async checkPermissions() {
        if (this.checking) return;
        this.checking = true;
        try {
            const status = await this.invoke('status');
            this.permissions = status.mac
                ? status
                : {
                      ...status,
                      microphone: this.permissions.microphone === 'granted' ? 'granted' : status.microphone,
                      screen: this.permissions.screen || status.screen,
                  };
            if (this.permissions.screen !== 'granted') this.audioReady = false;
            if (this.step === 1 && status.mac && status.screen === 'granted' && !this.audioReady) {
                this.audioReady = await this.invoke('audio');
            }
        } catch {
            this.error = 'Could not check permissions. Please try again.';
        } finally {
            this.checking = false;
        }
    }
    async action(work) {
        if (this.busy) return;
        this.busy = true;
        this.error = '';
        try {
            await work();
        } catch (e) {
            this.error = e.message || 'Something went wrong. Please try again.';
        } finally {
            this.busy = false;
        }
    }
    get validEmail() {
        const email = this.email.trim();
        return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    }
    async submit(e) {
        e.preventDefault();
        if (!this.codeSent && !this.validEmail) return;
        await this.action(async () => {
            if (!this.codeSent) {
                await cheatingDaddy.auth.sendCode(this.email.trim().toLowerCase());
                this.codeSent = true;
                this.cooldown = 24;
            } else {
                this.user = (await cheatingDaddy.auth.verifyCode(this.email.trim().toLowerCase(), this.code)).user;
                this.code = '';
                await cheatingDaddy.storage.updatePreference('lastOpenedLocal', false);
                await this.next(1);
            }
        });
    }
    async microphone() {
        await this.action(async () => {
            if (this.permissions.mac) await this.invoke('microphone');
            else {
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                stream.getTracks().forEach(t => t.stop());
                this.permissions = { ...this.permissions, microphone: 'granted' };
            }
            await this.checkPermissions();
        });
    }
    async screen() {
        await this.action(async () => {
            this.screenRequested = true;
            await this.save();
            if (this.permissions.mac) {
                await this.invoke('screen');
                await this.checkPermissions();
                if (this.permissions.screen === 'granted') {
                    if (!this.audioReady)
                        this.error = 'System audio is not ready yet. Enable access in System Settings, then restart and check again.';
                }
            } else {
                const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
                this.audioReady = stream.getAudioTracks().some(t => t.readyState === 'live');
                stream.getTracks().forEach(t => t.stop());
                this.permissions = { ...this.permissions, screen: 'granted' };
                if (!this.audioReady) this.error = 'No system audio track was available. You can continue and configure audio later.';
            }
        });
    }
    async finish(local) {
        await this.action(async () => {
            await cheatingDaddy.storage.updatePreference('lastOpenedLocal', local);
            await cheatingDaddy.storage.updateConfig('onboardingState', { version: 1, step: 2, completedAt: Date.now() });
            await cheatingDaddy.storage.updateConfig('onboarded', true);
            this.onComplete();
        });
    }
    stopConfetti() {
        clearInterval(this.confettiTimer);
        this.confettiTimer = null;
        this.confetti?.reset();
    }
    celebrate() {
        this.stopConfetti();
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const canvas = this.shadowRoot.querySelector('canvas');
        if (!canvas) return;
        this.confetti = confetti.create(canvas, { resize: true, disableForReducedMotion: true });
        let bursts = 0;
        // Stagger small library emissions rather than dropping one synchronized sheet.
        this.confettiTimer = setInterval(() => {
            const batches = bursts < 36 ? 5 : Math.max(1, Math.ceil((60 - bursts) / 4.8));
            for (let batch = 0; batch < batches; batch++) {
                this.confetti({
                    particleCount: 2,
                    angle: 270,
                    spread: 70,
                    startVelocity: 3 + Math.random() * 9,
                    gravity: 0.65 + Math.random() * 0.45,
                    drift: (Math.random() - 0.5) * 0.6,
                    ticks: 400,
                    scalar: 1 + Math.random() * 0.4,
                    origin: { x: Math.random(), y: -0.03 - Math.random() * 0.15 },
                });
            }
            if (++bursts >= 60) {
                clearInterval(this.confettiTimer);
                this.confettiTimer = null;
            }
        }, 40);
    }
    permissionCheck() {
        return html`<span class="ready" role="img" aria-label="Access enabled">
            <svg
                viewBox="0 0 256 256"
                fill="none"
                stroke="currentColor"
                stroke-width="24"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
            >
                <polyline points="216 72 104 184 48 128"></polyline>
            </svg>
        </span>`;
    }
    render() {
        return html`<header>
                <div class="onboarding-heading">
                    <div class="wordmark">optimus</div>
                    <progress aria-label="Setup progress" max="3" value=${this.step + 1}></progress>
                </div>
                <button class="onboarding-close" type="button" aria-label="Close" @click=${() => this.onClose()}>
                    <svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                        <path
                            d="M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z"
                        />
                    </svg>
                </button>
            </header>
            <main>
                <div class="panel">
                    ${
                        this.loading
                            ? html`<p>Loading setup…</p>`
                            : this.step === 0
                              ? html`
                                    <h1>Try Optimus Cloud.</h1>
                                    <p>Live answers from your meeting audio and screen, without downloading models.</p>
                                    <form @submit=${e => this.submit(e)}>
                                        <label for="auth">${this.codeSent ? 'Verification code' : 'Email address'}</label>
                                        ${
                                            this.codeSent
                                                ? html`<input
                                                      id="auth"
                                                      inputmode="numeric"
                                                      autocomplete="one-time-code"
                                                      placeholder="6-digit code"
                                                      pattern="[0-9]{6}"
                                                      maxlength="6"
                                                      required
                                                      .value=${this.code}
                                                      @input=${e => (this.code = e.target.value)}
                                                      ?disabled=${this.busy}
                                                  />`
                                                : html`<input
                                                      id="auth"
                                                      type="email"
                                                      autocomplete="email"
                                                      placeholder="you@example.com"
                                                      required
                                                      .value=${this.email}
                                                      @input=${e => (this.email = e.target.value)}
                                                      ?disabled=${this.busy}
                                                  />`
                                        }
                                        <div class="actions">
                                            ${
                                                this.codeSent
                                                    ? html`
                                                          <button
                                                              type="button"
                                                              class="text"
                                                              ?disabled=${this.busy}
                                                              @click=${() => {
                                                                  this.codeSent = false;
                                                                  this.code = '';
                                                              }}
                                                          >
                                                              Change email</button
                                                          ><button
                                                              type="button"
                                                              class="text"
                                                              ?disabled=${this.busy || this.cooldown > 0}
                                                              @click=${() =>
                                                                  this.action(async () => {
                                                                      await cheatingDaddy.auth.sendCode(this.email.trim().toLowerCase());
                                                                      this.cooldown = 24;
                                                                  })}
                                                          >
                                                              ${this.cooldown ? 'Resend shortly' : 'Resend code'}
                                                          </button>
                                                      `
                                                    : html`<button
                                                          type="button"
                                                          class="text"
                                                          ?disabled=${this.busy}
                                                          @click=${() => this.action(() => this.next(1))}
                                                      >
                                                          Skip login
                                                      </button>`
                                            }

                                            <button
                                                type="submit"
                                                class="button ${this.codeSent || this.validEmail ? 'primary' : ''}"
                                                ?disabled=${this.busy || (!this.codeSent && !this.validEmail)}
                                            >
                                                ${this.busy ? 'Please wait…' : this.codeSent ? 'Verify and continue' : 'Continue'}
                                            </button>
                                        </div>
                                    </form>
                                `
                              : this.step === 1
                                ? html`<h1>Set up access.</h1>
                                      <div class="row">
                                          <div>Microphone<small>Hear your side of the conversation.</small></div>
                                          ${this.permissions.microphone === 'granted' ? this.permissionCheck() : html`<button class="button" ?disabled=${this.busy} @click=${() => this.microphone()}>Enable</button>`}
                                      </div>
                                      <div class="row">
                                          <div>Screen & system audio<small>Read your screen and hear meeting audio.</small></div>
                                          ${this.audioReady && this.permissions.screen === 'granted' ? this.permissionCheck() : html`<button class="button" ?disabled=${this.busy || this.checking} @click=${() => this.screen()}>${this.checking ? 'Checking…' : 'Enable'}</button>`}
                                      </div>
                                      <div class="actions">
                                          <button type="button" class="text" ?disabled=${this.busy} @click=${() => this.action(() => this.next(2))}>
                                              Skip for now
                                          </button>
                                          ${
                                              this.audioReady && this.permissions.microphone === 'granted'
                                                  ? html`<button
                                                        class="button primary"
                                                        ?disabled=${this.busy}
                                                        @click=${() => this.action(() => this.next(2))}
                                                    >
                                                        Continue
                                                    </button>`
                                                  : ''
                                          }
                                      </div> `
                                : html`<h1>You’re in.</h1>
                                      <ul class="features">
                                          <li><img src="assets/icons/phosphor/sparkle.svg" alt="" />State-of-the-art AI</li>
                                          <li><img src="assets/icons/phosphor/lightning.svg" alt="" />Automatic answers</li>
                                          <li><img src="assets/icons/phosphor/smiley.svg" alt="" />Best user experience</li>
                                          <li><img src="assets/icons/phosphor/sliders-horizontal.svg" alt="" />Customizable AI</li>
                                          <li><img src="assets/icons/phosphor/eye-slash.svg" alt="" />Invisible to screen share</li>
                                      </ul>
                                      <div class="actions">
                                          ${!this.user ? html`<button class="text" ?disabled=${this.busy} @click=${() => this.action(() => this.next(0))}>Try Cloud</button>` : ''}
                                          <button class="button primary" ?disabled=${this.busy} @click=${() => this.finish(!this.user)}>
                                              ${this.user ? 'Try Cloud now' : 'Continue to Optimus'}
                                          </button>
                                      </div>
                                      <canvas aria-hidden="true"></canvas>`
                    }
                    ${this.error ? html`<p class="error" role="alert">${this.error}</p>` : ''}
                </div>
            </main>`;
    }
}
customElements.define('onboarding-view', OnboardingView);
