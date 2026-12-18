import { html, css, LitElement } from '../../assets/lit-core-2.7.4.min.js';
import { brandStyles } from '../brandStyles.js';

// Cloud start dialog: job description and resume (step 1), meeting platform and answer style (step 2).
// open() resolves to the choices, or null if cancelled. The JD and resume are per session; the platform and
// answer style are remembered in local preferences. Everything is optional.

const ZOOM_FIXES_URL = 'https://cheatingdaddy.com/help/zoom-fixes';
const ACCEPT = '.pdf,.docx,.txt,.md';
const MAX_BYTES = 5 * 1024 * 1024;

// Phosphor Icons (regular), MIT.
const icon = (d, size = 18) =>
    html`<svg width=${size} height=${size} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d=${d} /></svg>`;
const ICONS = {
    info: 'M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm16-40a8,8,0,0,1-8,8,16,16,0,0,1-16-16V128a8,8,0,0,1,0-16,16,16,0,0,1,16,16v40A8,8,0,0,1,144,176ZM112,84a12,12,0,1,1,12,12A12,12,0,0,1,112,84Z',
    warning:
        'M236.8,188.09,149.35,36.22h0a24.76,24.76,0,0,0-42.7,0L19.2,188.09a23.51,23.51,0,0,0,0,23.72A24.35,24.35,0,0,0,40.55,224h174.9a24.35,24.35,0,0,0,21.33-12.19A23.51,23.51,0,0,0,236.8,188.09ZM222.93,203.8a8.5,8.5,0,0,1-7.48,4.2H40.55a8.5,8.5,0,0,1-7.48-4.2,7.59,7.59,0,0,1,0-7.72L120.52,44.21a8.75,8.75,0,0,1,15,0l87.45,151.87A7.59,7.59,0,0,1,222.93,203.8ZM120,144V104a8,8,0,0,1,16,0v40a8,8,0,0,1-16,0Zm20,36a12,12,0,1,1-12-12A12,12,0,0,1,140,180Z',
    upload: 'M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,51.31,188.69,80H160ZM200,216H56V40h88V88a8,8,0,0,0,8,8h48V216Zm-42.34-77.66a8,8,0,0,1-11.32,11.32L136,139.31V184a8,8,0,0,1-16,0V139.31l-10.34,10.35a8,8,0,0,1-11.32-11.32l24-24a8,8,0,0,1,11.32,0Z',
    file: 'M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,51.31,188.69,80H160ZM200,216H56V40h88V88a8,8,0,0,0,8,8h48V216Zm-32-80a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,136Zm0,32a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,168Z',
    close: 'M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z',
};
// Meeting app logos from the internal icon pack (solid-rounded), in src/assets/svg. Drawn as a mask so they take the text color.
const PLATFORM_SVGS = { zoom: 'assets/svg/zoom.svg', meet: 'assets/svg/google.svg', teams: 'assets/svg/teams.svg', other: 'assets/svg/more.svg' };
const platformIcon = id =>
    PLATFORM_SVGS[id] ? html`<span class="pack-icon" style="--icon: url('${PLATFORM_SVGS[id]}')" aria-hidden="true"></span>` : icon(ICONS[id], 22);

const PLATFORMS = [
    { id: 'zoom', label: 'Zoom' },
    { id: 'meet', label: 'Google Meet' },
    { id: 'teams', label: 'Microsoft Teams' },
    { id: 'other', label: 'Other' },
];
const LENGTHS = [
    { id: 'short', label: 'Short' },
    { id: 'normal', label: 'Normal' },
    { id: 'long', label: 'Long' },
];

export class StartSessionDialog extends LitElement {
    static properties = {
        onExternalLink: { type: Function },
        _step: { state: true },
        _jobDescription: { state: true },
        _resume: { state: true },
        _platform: { state: true },
        _answerLength: { state: true },
        _bulletPoints: { state: true },
        _dragging: { state: true },
    };

    static styles = [
        brandStyles,
        css`
            dialog {
                box-sizing: border-box;
                width: min(820px, calc(100% - 32px));
                max-height: calc(100% - 32px);
                padding: 0;
                border: 1px solid var(--neutral-d7d5e4, #d7d5e4);
                border-radius: 18px;
                color: var(--neutral-171717, #171717);
                background: var(--neutral-ffffff, #ffffff);
                box-shadow: 0 20px 60px #0003;
                overflow: hidden;
                -webkit-app-region: no-drag;
                font-family: var(--font);
            }
            dialog::backdrop {
                background: #17172566;
            }
            .layout {
                display: grid;
                grid-template-columns: 220px 1fr;
                max-height: calc(100vh - 34px);
            }
            .rail {
                padding: 28px 24px;
                background: var(--neutral-fafafa, #fafafa);
                border-right: 1px solid var(--neutral-ececf0, #ececf0);
            }
            .rail h2 {
                margin: 0;
                font-size: 22px;
                font-weight: 500;
                letter-spacing: -0.02em;
            }
            .rail p {
                margin: 8px 0 28px;
                font-size: 13px;
                line-height: 1.5;
                color: var(--neutral-666666, #666666);
            }
            .steps {
                display: grid;
                gap: 18px;
                margin: 0;
                padding: 0;
                list-style: none;
            }
            .steps li {
                display: flex;
                align-items: center;
                gap: 12px;
                font-size: 14px;
                color: var(--neutral-666666, #666666);
            }
            .steps li[aria-current='step'] {
                color: inherit;
                font-weight: 500;
            }
            .step-dot {
                display: grid;
                place-items: center;
                width: 22px;
                height: 22px;
                color: var(--neutral-a1a1aa, #a1a1aa);
            }
            .steps li[aria-current='step'] .step-dot,
            .steps li.done .step-dot {
                color: #1648e5;
            }
            .content {
                position: relative;
                display: flex;
                flex-direction: column;
                gap: 18px;
                padding: 28px;
                overflow: auto;
            }
            button.brand-segment {
                font-family: var(--font);
                cursor: pointer;
            }
            .close {
                position: absolute;
                top: 16px;
                right: 16px;
                display: grid;
                place-items: center;
                width: 30px;
                height: 30px;
                padding: 0;
                border: 0;
                border-radius: 8px;
                background: none;
                box-shadow: none;
                color: inherit;
            }
            .field {
                display: grid;
                gap: 8px;
            }
            .label {
                font-size: 14px;
                font-weight: 500;
            }
            .hint {
                margin: 0;
                font-size: 12px;
                line-height: 1.5;
                color: var(--neutral-666666, #666666);
            }
            textarea {
                box-sizing: border-box;
                width: 100%;
                height: 140px;
                resize: none;
            }
            .dropzone {
                display: flex;
                align-items: center;
                gap: 12px;
                padding: 16px;
                border: 1px dashed var(--neutral-cacad3, #cacad3);
                border-radius: 12px;
                font-size: 13px;
                cursor: pointer;
            }
            .dropzone.dragging {
                border-color: #1648e5;
                background: #1648e50d;
            }
            .dropzone.error {
                border-color: #b42318;
            }
            .dropzone .grow {
                flex: 1;
                min-width: 0;
            }
            .dropzone .name {
                font-weight: 500;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }
            .link-button {
                padding: 4px 8px;
                border: 0;
                background: none;
                box-shadow: none;
                text-shadow: none;
                color: #1648e5;
                font-size: 13px;
            }
            details summary {
                cursor: pointer;
                font-size: 12px;
                color: var(--neutral-666666, #666666);
            }
            details pre {
                max-height: 160px;
                overflow: auto;
                margin: 8px 0 0;
                padding: 10px;
                border-radius: 8px;
                background: var(--neutral-fafafa, #fafafa);
                font: 12px/1.5 var(--font);
                white-space: pre-wrap;
            }
            .platforms {
                display: grid;
                grid-template-columns: repeat(4, 1fr);
                gap: 8px;
            }
            .platform {
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 6px;
                padding: 12px 6px;
                border: 1px solid var(--neutral-d7d5e4, #d7d5e4);
                border-radius: 12px;
                background: none;
                box-shadow: none;
                text-shadow: none;
                color: inherit;
                font-size: 12px;
            }
            .pack-icon {
                width: 22px;
                height: 22px;
                background: currentColor;
                -webkit-mask: var(--icon) center / contain no-repeat;
                mask: var(--icon) center / contain no-repeat;
            }
            .pack-icon.step-icon {
                width: 20px;
                height: 20px;
            }
            .platform[aria-checked='true'] {
                border-color: #1648e5;
                box-shadow: 0 0 0 1px #1648e5;
            }
            .note {
                display: flex;
                gap: 10px;
                padding: 12px;
                border-radius: 12px;
                font-size: 12px;
                line-height: 1.5;
                background: #1648e50d;
            }
            .note svg {
                flex-shrink: 0;
                margin-top: 1px;
                color: #1648e5;
            }
            .note.warning {
                background: #b4530914;
            }
            .note.warning svg {
                color: #b45309;
            }
            .tabs {
                display: inline-flex;
                gap: 4px;
                padding: 4px;
                border-radius: 10px;
                background: var(--neutral-f2f2f5, #f2f2f5);
            }
            .tabs button {
                padding: 6px 16px;
                border: 0;
                border-radius: 7px;
                background: none;
                box-shadow: none;
                text-shadow: none;
                color: inherit;
                font-size: 13px;
            }
            .tabs button[aria-checked='true'] {
                background: var(--neutral-ffffff, #ffffff);
                box-shadow: 0 1px 3px #0000001f;
                font-weight: 500;
            }
            .toggle {
                display: flex;
                align-items: center;
                gap: 10px;
                font-size: 14px;
            }
            .actions {
                display: flex;
                justify-content: flex-end;
                gap: 12px;
                margin-top: 4px;
            }
            .actions .secondary {
                background: none;
                border: 0;
                box-shadow: none;
                text-shadow: none;
                color: inherit;
                padding: 8px 12px;
            }
            .sr-only {
                position: absolute;
                width: 1px;
                height: 1px;
                overflow: hidden;
                clip: rect(0 0 0 0);
            }
            @media (max-width: 700px) {
                .layout {
                    grid-template-columns: 1fr;
                }
                .rail {
                    display: none;
                }
                .platforms {
                    grid-template-columns: repeat(2, 1fr);
                }
            }

            :host-context([data-theme='dark']) dialog {
                color: #ededed;
                background: #111113;
                border-color: #2c2c32;
            }
            :host-context([data-theme='dark']) .rail {
                background: #0c0c0e;
                border-right-color: #1f1f24;
            }
            :host-context([data-theme='dark']) :is(.rail p, .steps li, .hint, details summary) {
                color: #9a9aa4;
            }
            :host-context([data-theme='dark']) :is(.platform, .dropzone) {
                border-color: #2e2e34;
            }
            :host-context([data-theme='dark']) .steps li[aria-current='step'] {
                color: #ededed;
            }
            :host-context([data-theme='dark']) .step-dot {
                color: #6b6b75;
            }
            :host-context([data-theme='dark']) :is(.steps li[aria-current='step'] .step-dot, .steps li.done .step-dot) {
                color: #e4ff00;
            }
            :host-context([data-theme='dark']) .platform[aria-checked='true'],
            :host-context([data-theme='dark']) .dropzone.dragging {
                border-color: #e4ff00;
                box-shadow: 0 0 0 1px #e4ff00;
            }
            :host-context([data-theme='dark']) .link-button,
            :host-context([data-theme='dark']) .note svg {
                color: #e4ff00;
            }
            :host-context([data-theme='dark']) .note {
                background: #e4ff000d;
            }
            :host-context([data-theme='dark']) .note.warning {
                background: #f59e0b1a;
            }
            :host-context([data-theme='dark']) .note.warning svg {
                color: #f59e0b;
            }
            :host-context([data-theme='dark']) .tabs {
                background: #1a1a1f;
            }
            :host-context([data-theme='dark']) .tabs button[aria-checked='true'] {
                background: #2a2a31;
            }
            :host-context([data-theme='dark']) details pre {
                background: #0c0c0e;
            }
        `,
    ];

    constructor() {
        super();
        this._resolve = null;
        this.onExternalLink = () => {};
        this._reset();
    }

    _reset() {
        this._step = 1;
        this._jobDescription = '';
        this._resume = null; // { state: 'parsing' | 'ready' | 'error', name, uploadId?, markdown?, error? }
        this._dragging = false;
        this._parseToken = 0;
    }

    /** Shows the dialog. Resolves to the session details, or null if the user cancels. */
    async open() {
        if (this._resolve) return null;
        this._reset();
        const prefs = await cheatingDaddy.storage.getPreferences().catch(() => ({}));
        this._platform = ['zoom', 'meet', 'teams', 'other'].includes(prefs.meetingPlatform) ? prefs.meetingPlatform : '';
        this._answerLength = ['short', 'normal', 'long'].includes(prefs.answerLength) ? prefs.answerLength : 'normal';
        this._bulletPoints = prefs.bulletPoints === true;
        const result = new Promise(resolve => (this._resolve = resolve));
        await this.updateComplete;
        this.renderRoot.querySelector('dialog').showModal();
        return result;
    }

    _finish(value) {
        this.renderRoot.querySelector('dialog')?.close();
        const resolve = this._resolve;
        this._resolve = null;
        this._parseToken++;
        resolve?.(value);
    }

    async _start() {
        if (this._resume?.state === 'parsing') return;
        await Promise.all([
            cheatingDaddy.storage.updatePreference('meetingPlatform', this._platform || ''),
            cheatingDaddy.storage.updatePreference('answerLength', this._answerLength),
            cheatingDaddy.storage.updatePreference('bulletPoints', this._bulletPoints),
        ]).catch(() => {});
        const details = { answerLength: this._answerLength, bulletPoints: this._bulletPoints };
        if (this._platform) details.platform = this._platform;
        if (this._jobDescription.trim()) details.jobDescription = this._jobDescription.trim();
        if (this._resume?.state === 'ready') {
            details.resumeUploadId = this._resume.uploadId;
            details.resumeFileName = this._resume.name;
        }
        this._finish(details);
    }

    async _chooseFile(file) {
        if (!file) return;
        const ext = file.name.split('.').pop().toLowerCase();
        if (!['pdf', 'docx', 'txt', 'md'].includes(ext)) {
            this._resume = { state: 'error', name: file.name, error: 'Upload a PDF, DOCX, TXT or MD file.' };
            return;
        }
        if (file.size > MAX_BYTES) {
            this._resume = { state: 'error', name: file.name, error: 'Files can be up to 5 MB.' };
            return;
        }
        const token = ++this._parseToken;
        this._resume = { state: 'parsing', name: file.name };
        try {
            const parsed = await cheatingDaddy.documents.parse(file);
            if (token !== this._parseToken) return;
            this._resume = { state: 'ready', name: parsed.fileName || file.name, uploadId: parsed.uploadId, markdown: parsed.markdown };
        } catch (error) {
            if (token !== this._parseToken) return;
            this._resume = { state: 'error', name: file.name, error: error.message || 'This file could not be read.' };
        }
    }

    _removeResume() {
        this._parseToken++;
        this._resume = null;
    }

    _onDrop(event) {
        event.preventDefault();
        this._dragging = false;
        this._chooseFile(event.dataTransfer?.files?.[0]);
    }

    _renderResume() {
        const resume = this._resume;
        const pick = () => this.renderRoot.querySelector('#resume-file').click();
        return html`
            <div
                class="dropzone ${this._dragging ? 'dragging' : ''} ${resume?.state === 'error' ? 'error' : ''}"
                role="button"
                tabindex="0"
                aria-describedby="resume-hint"
                @click=${event => {
                    if (!event.target.closest('button') && resume?.state !== 'parsing') pick();
                }}
                @keydown=${event => {
                    if ((event.key === 'Enter' || event.key === ' ') && event.target === event.currentTarget) {
                        event.preventDefault();
                        pick();
                    }
                }}
                @dragover=${event => {
                    event.preventDefault();
                    this._dragging = true;
                }}
                @dragleave=${() => (this._dragging = false)}
                @drop=${this._onDrop}
            >
                ${icon(resume?.state === 'ready' ? ICONS.file : ICONS.upload, 22)}
                <div class="grow">
                    ${
                        !resume
                            ? html`<div class="name">Drop your resume here or click to choose</div>
                                  <div class="hint">PDF, DOCX, TXT or MD, up to 5 MB</div>`
                            : html`<div class="name">${resume.name}</div>
                                  <div class="hint" role="status">
                                      ${resume.state === 'parsing' ? 'Reading your resume…' : resume.state === 'ready' ? 'Ready' : resume.error}
                                  </div>`
                    }
                </div>
                ${
                    resume && resume.state !== 'parsing'
                        ? html`<button class="link-button brand-segment" type="button" @click=${this._removeResume}>Remove</button>`
                        : ''
                }
            </div>
            <input
                id="resume-file"
                class="sr-only"
                type="file"
                accept=${ACCEPT}
                tabindex="-1"
                aria-hidden="true"
                @change=${event => {
                    this._chooseFile(event.target.files?.[0]);
                    event.target.value = '';
                }}
            />
            ${
                resume?.state === 'ready'
                    ? html`<details>
                          <summary>Show the text the AI will read</summary>
                          <pre>${resume.markdown}</pre>
                      </details>`
                    : ''
            }
        `;
    }

    _renderDetails() {
        return html`
            <div class="field">
                <label class="label" for="job-description">Job description</label>
                <textarea
                    id="job-description"
                    autofocus
                    maxlength="20000"
                    placeholder="Paste the job description (optional)"
                    .value=${this._jobDescription}
                    @input=${event => (this._jobDescription = event.target.value)}
                ></textarea>
            </div>
            <div class="field">
                <span class="label" id="resume-label">Resume</span>
                ${this._renderResume()}
                <p class="hint" id="resume-hint">Used only for this session. You can skip it.</p>
            </div>
            <div class="actions">
                <button class="secondary brand-segment" type="button" @click=${() => this._finish(null)}>Cancel</button>
                <button class="btn-primary" type="button" @click=${() => (this._step = 2)}>Next</button>
            </div>
        `;
    }

    _renderPreferences() {
        const isMac = cheatingDaddy.isMacOS || navigator.platform.includes('Mac');
        return html`
            <div class="field">
                <span class="label" id="platform-label">Where is your call?</span>
                <div class="platforms" role="radiogroup" aria-labelledby="platform-label">
                    ${PLATFORMS.map(
                        p =>
                            html`<button
                                class="platform brand-segment"
                                type="button"
                                role="radio"
                                aria-checked=${String(this._platform === p.id)}
                                @click=${() => (this._platform = p.id)}
                            >
                                ${platformIcon(p.id)}<span>${p.label}</span>
                            </button>`
                    )}
                </div>
            </div>
            <div class="note">
                ${icon(ICONS.info, 16)}
                <span>For the best results, join your call from a web browser instead of the desktop app.</span>
            </div>
            ${
                this._platform === 'zoom' && isMac
                    ? html`<div class="note warning" role="alert">
                          ${icon(ICONS.warning, 16)}
                          <span
                              >Zoom on macOS can show hidden windows when you share your screen. Turn on Advanced capture with window filtering in
                              Zoom's settings.
                              <button class="link-button brand-segment" type="button" @click=${() => this.onExternalLink(ZOOM_FIXES_URL)}>
                                  How to fix it
                              </button></span
                          >
                      </div>`
                    : ''
            }
            <div class="field">
                <span class="label" id="length-label">Answer length</span>
                <div class="tabs" role="radiogroup" aria-labelledby="length-label">
                    ${LENGTHS.map(
                        l =>
                            html`<button
                                class="brand-segment"
                                type="button"
                                role="radio"
                                aria-checked=${String(this._answerLength === l.id)}
                                @click=${() => (this._answerLength = l.id)}
                            >
                                ${l.label}
                            </button>`
                    )}
                </div>
            </div>
            <label class="toggle">
                <input type="checkbox" .checked=${this._bulletPoints} @change=${event => (this._bulletPoints = event.target.checked)} />
                More bullet points
            </label>
            <p class="hint">Answer length, bullet points and platform are saved for next time.</p>
            <div class="actions">
                <button class="secondary brand-segment" type="button" @click=${() => (this._step = 1)}>Back</button>
                <button class="btn-primary" type="button" ?disabled=${this._resume?.state === 'parsing'} @click=${this._start}>
                    ${this._resume?.state === 'parsing' ? 'Reading resume…' : 'Start session'}
                </button>
            </div>
        `;
    }

    render() {
        return html`<dialog
            aria-labelledby="start-title"
            @cancel=${event => {
                event.preventDefault();
                this._finish(null);
            }}
            @dragover=${event => event.preventDefault()}
            @drop=${event => event.preventDefault()}
        >
            <div class="layout">
                <aside class="rail">
                    <h2 id="start-title">Start session</h2>
                    <p>Add details for this call. Everything is optional.</p>
                    <ol class="steps">
                        <li class=${this._step > 1 ? 'done' : ''} aria-current=${this._step === 1 ? 'step' : 'false'}>
                            <span class="step-dot"
                                ><span class="pack-icon step-icon" style="--icon: url('assets/svg/details.svg')" aria-hidden="true"></span></span
                            >Details
                        </li>
                        <li aria-current=${this._step === 2 ? 'step' : 'false'}>
                            <span class="step-dot"
                                ><span class="pack-icon step-icon" style="--icon: url('assets/svg/preferences.svg')" aria-hidden="true"></span></span
                            >Preferences
                        </li>
                    </ol>
                </aside>
                <div class="content">
                    <button class="close brand-segment" type="button" aria-label="Close" @click=${() => this._finish(null)}>
                        ${icon(ICONS.close)}
                    </button>
                    ${this._step === 1 ? this._renderDetails() : this._renderPreferences()}
                </div>
            </div>
        </dialog>`;
    }
}

customElements.define('start-session-dialog', StartSessionDialog);
