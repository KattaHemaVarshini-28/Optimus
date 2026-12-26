import { brandStyles } from '../brandStyles.js';
import { html, css, LitElement } from '../../assets/lit-core-2.7.4.min.js';

export class AssistantView extends LitElement {
    static styles = [
        css`
            :host {
                height: 100%;
                display: flex;
                flex-direction: column;
            }

            * {
                font-family: var(--font);
                cursor: default;
            }

            /* ── Response area ── */

            .response-container {
                flex: 1;
                overflow-y: auto;
                font-size: var(--response-font-size, 15px);
                line-height: var(--line-height);
                background: transparent;
                padding: var(--space-sm) var(--space-md);
                scroll-behavior: smooth;
                user-select: text;
                cursor: text;
                color: var(--text-primary);
            }

            .response-container * {
                user-select: text;
                cursor: text;
            }

            .response-container a {
                cursor: pointer;
            }

            .response-container [data-word] {
                display: inline-block;
            }

            /* ── Markdown ── */

            .response-container h1,
            .response-container h2,
            .response-container h3,
            .response-container h4,
            .response-container h5,
            .response-container h6 {
                margin: 1em 0 0.5em 0;
                color: var(--text-primary);
                font-weight: var(--font-weight-semibold);
            }

            .response-container h1 {
                font-size: 1.5em;
            }
            .response-container h2 {
                font-size: 1.3em;
            }
            .response-container h3 {
                font-size: 1.15em;
            }
            .response-container h4 {
                font-size: 1.05em;
            }
            .response-container h5,
            .response-container h6 {
                font-size: 1em;
            }

            .response-container p {
                margin: 0.6em 0;
                color: var(--text-primary);
            }

            .response-container ul,
            .response-container ol {
                margin: 0.6em 0;
                padding-left: 1.5em;
                color: var(--text-primary);
            }

            .response-container li {
                margin: 0.3em 0;
            }

            .response-container blockquote {
                margin: 0.8em 0;
                padding: 0.5em 1em;
                border-left: 2px solid var(--border-strong);
                background: var(--bg-surface-translucent, var(--bg-surface));
                border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
            }

            .response-container code {
                background: var(--bg-elevated-translucent, var(--bg-elevated));
                padding: 0.15em 0.4em;
                border-radius: var(--radius-sm);
                font-family: var(--font-mono);
                font-size: 0.85em;
            }

            .response-container pre {
                background: var(--bg-surface-translucent, var(--bg-surface));
                border: 1px solid var(--border);
                border-radius: var(--radius-md);
                padding: var(--space-md);
                overflow-x: auto;
                margin: 0.8em 0;
            }

            .response-container pre code {
                background: none;
                padding: 0;
            }

            .response-container a {
                color: var(--accent);
                text-decoration: underline;
                text-underline-offset: 2px;
            }

            .response-container strong,
            .response-container b {
                font-weight: var(--font-weight-semibold);
            }

            .response-container hr {
                border: none;
                border-top: 1px solid var(--border);
                margin: 1.5em 0;
            }

            .response-container table {
                border-collapse: collapse;
                width: 100%;
                margin: 0.8em 0;
            }

            .response-container th,
            .response-container td {
                border: 1px solid var(--border);
                padding: var(--space-sm);
                text-align: left;
            }

            .response-container th {
                background: var(--bg-surface);
                font-weight: var(--font-weight-semibold);
            }

            .response-container::-webkit-scrollbar {
                width: 6px;
            }

            .response-container::-webkit-scrollbar-track {
                background: transparent;
            }

            .response-container::-webkit-scrollbar-thumb {
                background: var(--border-strong);
                border-radius: 3px;
            }

            .response-container::-webkit-scrollbar-thumb:hover {
                background: var(--neutral-444444, #444444);
            }

            /* ── Response navigation strip ── */

            .response-nav {
                display: flex;
                align-items: center;
                justify-content: center;
                gap: var(--space-sm);
                padding: var(--space-xs) var(--space-md);
                border-top: 1px solid var(--border);
                background: transparent;
            }

            .nav-btn {
                background: none;
                border: none;
                color: var(--text-muted);
                cursor: pointer;
                padding: var(--space-xs);
                border-radius: var(--radius-sm);
                display: flex;
                align-items: center;
                justify-content: center;
                transition: color var(--transition);
            }

            .nav-btn:hover:not(:disabled) {
                color: var(--text-primary);
            }

            .nav-btn:disabled {
                opacity: 0.25;
                cursor: default;
            }

            .nav-btn svg {
                width: 14px;
                height: 14px;
            }

            .response-counter {
                font-size: var(--font-size-xs);
                color: var(--text-muted);
                font-family: var(--font-mono);
                min-width: 40px;
                text-align: center;
            }

            /* ── Bottom input bar ── */

            .input-bar {
                display: flex;
                align-items: center;
                gap: var(--space-sm);
                padding: var(--space-md);
                background: transparent;
            }

            .input-bar-inner {
                display: flex;
                align-items: center;
                flex: 1;
                background: var(--bg-elevated);
                border: 1px solid var(--border);
                border-radius: 100px;
                padding: 0 var(--space-md);
                height: 32px;
                transition: border-color var(--transition);
            }

            .input-bar-inner:focus-within {
                border-color: var(--accent);
            }

            .input-bar-inner input {
                flex: 1;
                background: none;
                color: var(--text-primary);
                border: none;
                padding: 0;
                font-size: var(--font-size-sm);
                font-family: var(--font);
                height: 100%;
                outline: none;
            }

            .input-bar-inner input::placeholder {
                color: var(--text-muted);
            }

            button.input-paste-btn,
            button.input-send-btn {
                background: transparent;
                border: none;
                box-shadow: none;
                color: var(--text-muted);
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                padding: 4px;
                margin-left: 4px;
                min-width: 0;
                border-radius: 6px;
                flex-shrink: 0;
                transition: color var(--transition);
            }

            button.input-paste-btn:hover,
            button.input-send-btn:hover {
                color: var(--text-primary);
            }

            button.input-paste-btn svg,
            button.input-send-btn svg {
                width: 14px;
                height: 14px;
            }

            .analyze-btn {
                position: relative;
                background: var(--bg-elevated);
                border: 1px solid var(--border);
                color: var(--text-primary);
                cursor: pointer;
                font-size: var(--font-size-xs);
                font-family: var(--font-mono);
                white-space: nowrap;
                padding: var(--space-xs) var(--space-md);
                border-radius: 100px;
                height: 32px;
                display: flex;
                align-items: center;
                gap: 4px;
                transition:
                    border-color 0.4s ease,
                    background var(--transition);
                flex-shrink: 0;
                overflow: hidden;
            }

            .analyze-btn:hover:not(.analyzing) {
                border-color: var(--accent);
                background: #3425c9;
                color: #fff;
            }

            .analyze-btn.analyzing {
                cursor: default;
                border-color: transparent;
            }

            .analyze-btn-content {
                display: flex;
                align-items: center;
                gap: 4px;
                transition: opacity 0.4s ease;
                z-index: 1;
                position: relative;
            }

            .analyze-btn.analyzing .analyze-btn-content {
                opacity: 0;
            }

            .analyze-canvas {
                position: absolute;
                inset: -1px;
                width: calc(100% + 2px);
                height: calc(100% + 2px);
                pointer-events: none;
            }
        `,
        css`
            .response-container {
                line-height: 1.7;
            }
            .response-container code {
                font-family: var(--font-mono);
            }
            .response-container pre {
                border: 1px solid var(--border);
                border-radius: 12px;
            }
            .response-container pre code {
                color: var(--text-primary);
            }
            .response-nav {
                gap: 8px;
            }
            .nav-btn {
                border: 1px solid var(--border);
                border-radius: 99px;
                padding: 6px;
            }
            .input-bar-inner {
                min-height: 40px;
                background: var(--bg-elevated);
                box-shadow: inset 0 1px 3px #00000008;
            }
            .input-bar-inner input {
                background: transparent;
                box-shadow: none;
                min-width: 0;
            }
            .analyze-btn {
                height: 40px;
            }
            .analyze-canvas {
                display: none;
            }
        `,
        brandStyles,
        css`
            button.analyze-btn {
                border-radius: 999px;
                padding: 10px 18px;
                font-family: var(--font);
                font-size: 13px;
                font-weight: 700;
                letter-spacing: -0.015em;
                line-height: 1;
                color: #ffffff;
                text-shadow: 0 -1px 1px rgba(6, 21, 88, 0.45);
                background: linear-gradient(180deg, #3569f7 0%, #1648e5 54%, #0d32ad 100%);
                border: 1px solid #0c2c99;
                box-shadow:
                    inset 0 1px 0 rgba(255, 255, 255, 0.42),
                    0 6px 20px -4px rgba(22, 72, 229, 0.52);
                transition:
                    filter 140ms ease,
                    box-shadow 140ms ease;
            }
            button.analyze-btn:hover:not(:disabled):not(.analyzing) {
                filter: brightness(1.06);
                color: #ffffff;
                background: linear-gradient(180deg, #3569f7 0%, #1648e5 54%, #0d32ad 100%);
                box-shadow:
                    inset 0 1px 0 rgba(255, 255, 255, 0.55),
                    0 8px 24px -4px rgba(22, 72, 229, 0.68);
            }
            button.analyze-btn:active:not(:disabled):not(.analyzing) {
                filter: brightness(0.94);
            }
            button.analyze-btn.analyzing:disabled {
                background: linear-gradient(180deg, #3569f7 0%, #1648e5 54%, #0d32ad 100%);
                color: #ffffff;
                border: 1px solid #0c2c99;
                box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.35);
                text-shadow: none;
                cursor: wait;
                opacity: 0.9;
            }
            :host-context([data-theme='dark']) button.analyze-btn {
                color: #03050a;
                text-shadow: none;
                background: linear-gradient(180deg, #f7ff5c 0%, #e4ff00 54%, #c4dc00 100%);
                border: 0;
                box-shadow:
                    inset 0 1px 0 rgba(255, 255, 255, 0.7),
                    0 0 24px -6px rgba(228, 255, 0, 0.7);
            }
            :host-context([data-theme='dark']) button.analyze-btn:hover:not(:disabled):not(.analyzing) {
                filter: brightness(1.06);
                color: #03050a;
                background: linear-gradient(180deg, #f7ff5c 0%, #e4ff00 54%, #c4dc00 100%);
                box-shadow:
                    inset 0 1px 0 rgba(255, 255, 255, 0.85),
                    0 0 32px -2px rgba(235, 255, 40, 0.9);
            }
            :host-context([data-theme='dark']) button.analyze-btn:active:not(:disabled):not(.analyzing) {
                filter: brightness(0.94);
            }
            :host-context([data-theme='dark']) button.analyze-btn.analyzing:disabled {
                background: linear-gradient(180deg, #f7ff5c 0%, #e4ff00 54%, #c4dc00 100%);
                color: #03050a;
                border: 0;
                box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.65);
                text-shadow: none;
                cursor: wait;
                opacity: 0.9;
            }
            .analyze-btn.analyzing .analyze-btn-content {
                opacity: 1;
            }
            /* brandStyles gives every text input 10px 12px padding; inside the pill only the pill's own padding should apply. */
            .input-bar-inner input#textInput {
                padding: 0;
                border-radius: 0;
            }

            /* ── Focus-free typing ── */
            .input-bar {
                position: relative;
            }
            .input-bar-inner {
                position: relative;
            }
            /* The ring replaces the border; brandStyles' themed border rules are more specific. */
            .input-bar-inner.free-typing {
                border-color: transparent !important;
            }
            .free-typing-ring {
                position: absolute;
                inset: -1px;
                width: calc(100% + 2px);
                height: calc(100% + 2px);
                overflow: visible;
                pointer-events: none;
            }
            .free-typing-ring rect {
                x: 0.75px;
                y: 0.75px;
                width: calc(100% - 1.5px);
                height: calc(100% - 1.5px);
                rx: 9px; /* matches the 9px corners brandStyles gives .input-bar-inner */
                fill: none;
                stroke: var(--accent);
                stroke-width: 1.5px;
                stroke-dasharray: 5 4;
                stroke-linecap: round;
                animation: free-typing-march 0.7s linear infinite;
            }
            @keyframes free-typing-march {
                to {
                    stroke-dashoffset: -9;
                }
            }
            .free-typing-hint {
                position: absolute;
                left: var(--space-md);
                bottom: calc(100% - 6px);
                display: flex;
                align-items: center;
                gap: 6px;
                max-width: calc(100% - 2 * var(--space-md));
                padding: 4px 10px;
                border: 1px solid var(--border);
                border-radius: 99px;
                background: var(--bg-elevated);
                color: var(--text-secondary);
                font-size: var(--font-size-xs);
                white-space: nowrap;
                overflow: hidden;
                pointer-events: none;
            }
            .free-typing-hint.error {
                color: var(--danger);
            }
            .free-typing-dot {
                flex: none;
                width: 6px;
                height: 6px;
                border-radius: 50%;
                background: var(--accent);
            }
            .free-typing-hint kbd {
                padding: 1px 5px;
                border: 1px solid var(--border);
                border-radius: 4px;
                font-family: var(--font-mono);
                font-size: 10px;
                color: var(--text-primary);
            }
            @media (prefers-reduced-motion: reduce) {
                .free-typing-ring rect {
                    animation: none;
                }
            }
            .analyze-spinner {
                width: 12px;
                height: 12px;
                border: 2px solid currentColor;
                border-right-color: transparent;
                border-radius: 50%;
                animation: analyze-spin 0.8s linear infinite;
            }
            @keyframes analyze-spin {
                to {
                    transform: rotate(360deg);
                }
            }
        `,
    ];

    static properties = {
        responses: { type: Array },
        currentResponseIndex: { type: Number },
        selectedProfile: { type: String },
        statusText: { type: String },
        isAwaitingResponse: { type: Boolean },
        onSendText: { type: Function },
        shouldAnimateResponse: { type: Boolean },
        isAnalyzing: { type: Boolean, state: true },
        _freeTyping: { state: true },
        _freeTypingShortcut: { state: true },
        _freeTypingError: { state: true },
        _copied: { state: true },
    };

    constructor() {
        super();
        this.responses = [];
        this.currentResponseIndex = -1;
        this.selectedProfile = 'interview';
        this.statusText = '';
        this.isAwaitingResponse = false;
        this.onSendText = () => {};
        this.isAnalyzing = false;
        this._animFrame = null;
        this._freeTyping = false;
        this._freeTypingShortcut = '';
        this._freeTypingError = '';
        this._copied = false;
    }

    getProfileNames() {
        return {
            interview: 'Job Interview',
            sales: 'Sales Call',
            meeting: 'Business Meeting',
            presentation: 'Presentation',
            negotiation: 'Negotiation',
            exam: 'Exam Assistant',
        };
    }

    getCurrentResponse() {
        const profileNames = this.getProfileNames();
        if (this.responses.length > 0 && this.currentResponseIndex >= 0) {
            return this.responses[this.currentResponseIndex];
        }
        if (this.isAwaitingResponse || this.isAnalyzing) {
            return this.statusText || 'Generating response...';
        }
        return `Listening to your ${profileNames[this.selectedProfile] || 'session'}...`;
    }

    renderMarkdown(content) {
        if (typeof window !== 'undefined' && window.marked) {
            try {
                window.marked.setOptions({
                    breaks: true,
                    gfm: true,
                    sanitize: false,
                });
                let rendered = window.marked.parse(content);
                rendered = this.wrapWordsInSpans(rendered);
                return rendered;
            } catch (error) {
                console.warn('Error parsing markdown:', error);
                return content;
            }
        }
        return content;
    }

    wrapWordsInSpans(html) {
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');
        const tagsToSkip = ['PRE'];

        function wrap(node) {
            if (node.nodeType === Node.TEXT_NODE && node.textContent.trim() && !tagsToSkip.includes(node.parentNode.tagName)) {
                const words = node.textContent.split(/(\s+)/);
                const frag = document.createDocumentFragment();
                words.forEach(word => {
                    if (word.trim()) {
                        const span = document.createElement('span');
                        span.setAttribute('data-word', '');
                        span.textContent = word;
                        frag.appendChild(span);
                    } else {
                        frag.appendChild(document.createTextNode(word));
                    }
                });
                node.parentNode.replaceChild(frag, node);
            } else if (node.nodeType === Node.ELEMENT_NODE && !tagsToSkip.includes(node.tagName)) {
                Array.from(node.childNodes).forEach(wrap);
            }
        }
        Array.from(doc.body.childNodes).forEach(wrap);
        return doc.body.innerHTML;
    }

    navigateToPreviousResponse() {
        if (this.currentResponseIndex > 0) {
            this.currentResponseIndex--;
            this.dispatchEvent(
                new CustomEvent('response-index-changed', {
                    detail: { index: this.currentResponseIndex },
                })
            );
            this.requestUpdate();
        }
    }

    navigateToNextResponse() {
        if (this.currentResponseIndex < this.responses.length - 1) {
            this.currentResponseIndex++;
            this.dispatchEvent(
                new CustomEvent('response-index-changed', {
                    detail: { index: this.currentResponseIndex },
                })
            );
            this.requestUpdate();
        }
    }

    scrollResponseUp() {
        const container = this.shadowRoot.querySelector('.response-container');
        if (container) {
            const scrollAmount = container.clientHeight * 0.3;
            container.scrollTop = Math.max(0, container.scrollTop - scrollAmount);
        }
    }

    scrollResponseDown() {
        const container = this.shadowRoot.querySelector('.response-container');
        if (container) {
            const scrollAmount = container.clientHeight * 0.3;
            container.scrollTop = Math.min(container.scrollHeight - container.clientHeight, container.scrollTop + scrollAmount);
        }
    }

    connectedCallback() {
        super.connectedCallback();

        if (window.require) {
            const { ipcRenderer } = window.require('electron');

            this.handlePreviousResponse = () => this.navigateToPreviousResponse();
            this.handleNextResponse = () => this.navigateToNextResponse();
            this.handleScrollUp = () => this.scrollResponseUp();
            this.handleScrollDown = () => this.scrollResponseDown();

            ipcRenderer.on('navigate-previous-response', this.handlePreviousResponse);
            ipcRenderer.on('navigate-next-response', this.handleNextResponse);
            ipcRenderer.on('scroll-response-up', this.handleScrollUp);
            ipcRenderer.on('scroll-response-down', this.handleScrollDown);
            this.handleFreeTyping = (_event, message) => this.applyFreeTyping(message);
            ipcRenderer.on('free-typing', this.handleFreeTyping);
            this.handlePasteFromIpc = (_event, text) => this.insertTextIntoInput(text);
            ipcRenderer.on('paste-clipboard-text', this.handlePasteFromIpc);
        }
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        this._stopWaveformAnimation();

        if (window.require) {
            const { ipcRenderer } = window.require('electron');
            if (this.handlePreviousResponse) ipcRenderer.removeListener('navigate-previous-response', this.handlePreviousResponse);
            if (this.handleNextResponse) ipcRenderer.removeListener('navigate-next-response', this.handleNextResponse);
            if (this.handleScrollUp) ipcRenderer.removeListener('scroll-response-up', this.handleScrollUp);
            if (this.handleScrollDown) ipcRenderer.removeListener('scroll-response-down', this.handleScrollDown);
            if (this.handleFreeTyping) ipcRenderer.removeListener('free-typing', this.handleFreeTyping);
            if (this.handlePasteFromIpc) ipcRenderer.removeListener('paste-clipboard-text', this.handlePasteFromIpc);
        }
        this._freeTyping = false;
        clearTimeout(this._freeTypingErrorTimer);
        clearTimeout(this._copyTimer);
    }

    /** Keys typed while focus-free typing is on arrive here from the main process. */
    applyFreeTyping(message) {
        if (!message || typeof message !== 'object') return;
        if (message.type === 'state') {
            this._freeTyping = message.active === true;
            if (this._freeTyping) this._freeTypingShortcut = String(message.shortcut || '');
            if (message.error) {
                this._freeTypingError = String(message.error);
                clearTimeout(this._freeTypingErrorTimer);
                this._freeTypingErrorTimer = setTimeout(() => (this._freeTypingError = ''), 3000);
            }
            if (!this._freeTyping && message.reason === 'send') this.handleSendText();
            return;
        }
        const input = this.shadowRoot.querySelector('#textInput');
        if (!input || !this._freeTyping || message.type !== 'input') return;
        if (typeof message.text === 'string') input.value = (input.value + message.text).slice(0, 4000);
        else if (message.erase === 'char') input.value = input.value.slice(0, -1);
        else if (message.erase === 'word') input.value = input.value.replace(/\S*\s*$/, '');
        input.scrollLeft = input.scrollWidth;
    }

    formatShortcut(shortcut) {
        if (!cheatingDaddy?.isMacOS) return shortcut;
        const symbols = { Cmd: '⌘', Command: '⌘', CommandOrControl: '⌘', Shift: '⇧', Alt: '⌥', Option: '⌥', Ctrl: '⌃', Control: '⌃' };
        const parts = shortcut.split('+');
        const key = parts.pop();
        return parts.map(part => symbols[part] || part).join('') + key;
    }

    renderFreeTypingHint() {
        if (this._freeTypingError) return html`<div class="free-typing-hint error" role="status">${this._freeTypingError}</div>`;
        if (!this._freeTyping) return '';
        return html`<button
            type="button"
            class="free-typing-hint"
            role="status"
            style="border:0;cursor:pointer;background:var(--bg-elevated);"
            @click=${() => window.require?.('electron')?.ipcRenderer?.send('stop-free-typing')}
        >
            <span class="free-typing-dot" aria-hidden="true"></span>
            Typing silently · <kbd>Enter</kbd> send · <kbd>Esc</kbd> or click to stop
        </button>`;
    }

    handleTextInputPointerDown() {
        if (!this._freeTyping && window.require) {
            const { ipcRenderer } = window.require('electron');
            ipcRenderer.send('start-free-typing');
        }
    }

    insertTextIntoInput(rawText) {
        if (typeof rawText !== 'string' || !rawText) return;
        const clean = rawText.replace(/\r?\n/g, ' ');
        const input = this.shadowRoot?.querySelector('#textInput');
        if (!input) return;

        const current = input.value || '';
        const start = typeof input.selectionStart === 'number' ? input.selectionStart : current.length;
        const end = typeof input.selectionEnd === 'number' ? input.selectionEnd : current.length;
        const updated = (current.slice(0, start) + clean + current.slice(end)).slice(0, 4000);
        input.value = updated;
        const cursor = Math.min(start + clean.length, updated.length);
        try {
            input.setSelectionRange(cursor, cursor);
        } catch (_) {}
        input.scrollLeft = input.scrollWidth;
    }

    async handlePasteText() {
        let text = '';
        try {
            if (window.cheatingDaddy?.readClipboardText) {
                text = await window.cheatingDaddy.readClipboardText();
            } else if (navigator.clipboard?.readText) {
                text = await navigator.clipboard.readText();
            }
        } catch (_) {}
        this.insertTextIntoInput(text);
    }

    async handleSendText() {
        const textInput = this.shadowRoot.querySelector('#textInput');
        if (window.require && this._freeTyping) {
            window.require('electron').ipcRenderer.send('stop-free-typing');
        }
        if (textInput && textInput.value.trim()) {
            const message = textInput.value.trim();
            textInput.value = '';
            textInput.blur();
            await this.onSendText(message);
        }
    }

    handleTextKeydown(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            this.handleSendText();
        } else if (e.key === 'Escape') {
            e.target?.blur?.();
        }
    }

    async handleScreenAnswer() {
        if (this.isAnalyzing) return;
        if (window.captureManualScreenshot) {
            this.isAnalyzing = true;
            try {
                await window.captureManualScreenshot();
            } finally {
                this.isAnalyzing = false;
            }
        }
    }

    _startWaveformAnimation() {
        const canvas = this.shadowRoot.querySelector('.analyze-canvas');
        if (!canvas || !canvas.offsetWidth || !canvas.offsetHeight) return;
        const ctx = canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;

        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
        ctx.scale(dpr, dpr);

        const dangerColor = getComputedStyle(this).getPropertyValue('--danger').trim() || '#EF4444';
        const startTime = performance.now();
        const FADE_IN = 0.5; // seconds
        const PARTICLE_SPREAD = 4; // px inward from border
        const PARTICLE_COUNT = 250;

        // Pill perimeter helpers
        const w = rect.width;
        const h = rect.height;
        const r = h / 2; // pill radius = half height
        const straightLen = w - 2 * r;
        const arcLen = Math.PI * r;
        const perimeter = 2 * straightLen + 2 * arcLen;

        // Given a distance along the perimeter, return {x, y, nx, ny} (position + inward normal)
        const pointOnPerimeter = d => {
            d = ((d % perimeter) + perimeter) % perimeter;
            // Top straight: left to right
            if (d < straightLen) {
                return { x: r + d, y: 0, nx: 0, ny: 1 };
            }
            d -= straightLen;
            // Right arc
            if (d < arcLen) {
                const angle = -Math.PI / 2 + (d / arcLen) * Math.PI;
                return {
                    x: w - r + Math.cos(angle) * r,
                    y: r + Math.sin(angle) * r,
                    nx: -Math.cos(angle),
                    ny: -Math.sin(angle),
                };
            }
            d -= arcLen;
            // Bottom straight: right to left
            if (d < straightLen) {
                return { x: w - r - d, y: h, nx: 0, ny: -1 };
            }
            d -= straightLen;
            // Left arc
            const angle = Math.PI / 2 + (d / arcLen) * Math.PI;
            return {
                x: r + Math.cos(angle) * r,
                y: r + Math.sin(angle) * r,
                nx: -Math.cos(angle),
                ny: -Math.sin(angle),
            };
        };

        // Pre-seed random offsets for stable particles
        const seeds = [];
        for (let i = 0; i < PARTICLE_COUNT; i++) {
            seeds.push({ pos: Math.random(), drift: Math.random(), depthSeed: Math.random() });
        }

        const draw = now => {
            const elapsed = (now - startTime) / 1000;
            const fade = Math.min(1, elapsed / FADE_IN);

            ctx.clearRect(0, 0, w, h);

            // ── Particle border ──
            ctx.fillStyle = dangerColor;
            for (let i = 0; i < PARTICLE_COUNT; i++) {
                const s = seeds[i];
                const along = (s.pos + s.drift * elapsed * 0.03) * perimeter;
                const depth = s.depthSeed * PARTICLE_SPREAD;
                const density = 1 - depth / PARTICLE_SPREAD;

                if (Math.random() > density) continue;

                const p = pointOnPerimeter(along);
                const px = p.x + p.nx * depth;
                const py = p.y + p.ny * depth;
                const size = 0.8 + density * 0.6;

                ctx.globalAlpha = fade * density * 0.85;
                ctx.beginPath();
                ctx.arc(px, py, size, 0, Math.PI * 2);
                ctx.fill();
            }

            // ── Waveform ──
            const midY = h / 2;
            const waves = [
                { freq: 3, amp: 0.35, speed: 2.5, opacity: 0.9, width: 1.8 },
                { freq: 5, amp: 0.2, speed: 3.5, opacity: 0.5, width: 1.2 },
                { freq: 7, amp: 0.12, speed: 5, opacity: 0.3, width: 0.8 },
            ];

            for (const wave of waves) {
                ctx.beginPath();
                ctx.strokeStyle = dangerColor;
                ctx.globalAlpha = wave.opacity * fade;
                ctx.lineWidth = wave.width;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';

                for (let x = 0; x <= w; x++) {
                    const norm = x / w;
                    const envelope = Math.sin(norm * Math.PI);
                    const y = midY + Math.sin(norm * Math.PI * 2 * wave.freq + elapsed * wave.speed) * (midY * wave.amp) * envelope;
                    if (x === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.stroke();
            }

            ctx.globalAlpha = 1;
            this._animFrame = requestAnimationFrame(draw);
        };

        this._animFrame = requestAnimationFrame(draw);
    }

    _stopWaveformAnimation() {
        if (this._animFrame) {
            cancelAnimationFrame(this._animFrame);
            this._animFrame = null;
        }
        const canvas = this.shadowRoot.querySelector('.analyze-canvas');
        if (canvas) {
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
    }

    scrollToBottom() {
        setTimeout(() => {
            const container = this.shadowRoot.querySelector('.response-container');
            if (container) {
                container.scrollTop = container.scrollHeight;
            }
        }, 0);
    }

    firstUpdated() {
        super.firstUpdated();
        this.updateResponseContent();
    }

    updated(changedProperties) {
        super.updated(changedProperties);
        if (
            changedProperties.has('responses') ||
            changedProperties.has('currentResponseIndex') ||
            changedProperties.has('isAwaitingResponse') ||
            changedProperties.has('isAnalyzing') ||
            changedProperties.has('statusText')
        ) {
            this.updateResponseContent();
        }

        if (changedProperties.has('isAnalyzing')) {
            if (this.isAnalyzing) {
                this._startWaveformAnimation();
            } else {
                this._stopWaveformAnimation();
            }
        }
    }

    updateResponseContent() {
        const container = this.shadowRoot.querySelector('#responseContainer');
        if (container) {
            const currentResponse = this.getCurrentResponse();
            const renderedResponse = this.renderMarkdown(currentResponse);
            container.innerHTML = renderedResponse;
            if (this.shouldAnimateResponse) {
                this.dispatchEvent(new CustomEvent('response-animation-complete', { bubbles: true, composed: true }));
            }
        }
    }

    async copyResponse() {
        const sel = this.shadowRoot?.getSelection?.()?.toString?.() || window.getSelection?.()?.toString?.() || '';
        const text = sel.trim() || this.getCurrentResponse();
        if (!text) return;
        try {
            await navigator.clipboard.writeText(text);
            this._copied = true;
            clearTimeout(this._copyTimer);
            this._copyTimer = setTimeout(() => (this._copied = false), 1500);
        } catch (err) {
            console.warn('Could not copy response:', err);
        }
    }

    render() {
        const hasResponses = this.responses.length > 0;
        const hasMultipleResponses = this.responses.length > 1;

        return html`
            <div class="response-container" id="responseContainer"></div>
            ${
                (this.isAwaitingResponse || this.isAnalyzing) && this.responses.length > 0
                    ? html`<div style="padding: 4px 16px; font-size: 12px; font-family: var(--font-mono); color: var(--text-muted);">
                          ${this.statusText || 'Generating response...'}
                      </div>`
                    : ''
            }
            ${
                hasResponses
                    ? html`
                          <div class="response-nav">
                              ${
                                  hasMultipleResponses
                                      ? html`
                                            <button
                                                class="nav-btn"
                                                @click=${this.navigateToPreviousResponse}
                                                ?disabled=${this.currentResponseIndex <= 0}
                                                aria-label="Previous response"
                                            >
                                                <svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                                                    <path
                                                        d="M224,128a8,8,0,0,1-8,8H59.31l58.35,58.34a8,8,0,0,1-11.32,11.32l-72-72a8,8,0,0,1,0-11.32l72-72a8,8,0,0,1,11.32,11.32L59.31,120H216A8,8,0,0,1,224,128Z"
                                                    />
                                                </svg>
                                            </button>
                                            <span class="response-counter">${this.currentResponseIndex + 1} of ${this.responses.length}</span>
                                            <button
                                                class="nav-btn"
                                                @click=${this.navigateToNextResponse}
                                                ?disabled=${this.currentResponseIndex >= this.responses.length - 1}
                                                aria-label="Next response"
                                            >
                                                <svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                                                    <path
                                                        d="M221.66,133.66l-72,72a8,8,0,0,1-11.32-11.32L196.69,136H40a8,8,0,0,1,0-16H196.69L138.34,61.66a8,8,0,0,1,11.32-11.32l72,72A8,8,0,0,1,221.66,133.66Z"
                                                    />
                                                </svg>
                                            </button>
                                        `
                                      : ''
                              }
                              <button class="nav-btn" @click=${this.copyResponse} aria-label="Copy response">
                                  ${
                                      this._copied
                                          ? html`<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                                                <path
                                                    d="M229.66,77.66l-128,128a8,8,0,0,1-11.32,0l-56-56a8,8,0,0,1,11.32-11.32L96,188.69,218.34,66.34a8,8,0,0,1,11.32,11.32Z"
                                                />
                                            </svg>`
                                          : html`<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                                                <path
                                                    d="M216,32H88a8,8,0,0,0-8,8V80H40a8,8,0,0,0-8,8V216a8,8,0,0,0,8,8H168a8,8,0,0,0,8-8V176h40a8,8,0,0,0,8-8V40A8,8,0,0,0,216,32ZM160,208H48V96H160Zm48-48H176V88a8,8,0,0,0-8-8H96V48H208Z"
                                                />
                                            </svg>`
                                  }
                              </button>
                          </div>
                      `
                    : ''
            }

            <div class="input-bar">
                ${this.renderFreeTypingHint()}
                <div class="input-bar-inner ${this._freeTyping ? 'free-typing' : ''}">
                    <input
                        type="text"
                        id="textInput"
                        placeholder=${this._freeTyping ? 'Start typing…' : 'Type or paste message (Ctrl+V)...'}
                        @pointerdown=${this.handleTextInputPointerDown}
                        @keydown=${this.handleTextKeydown}
                    />
                    <button type="button" class="input-paste-btn" aria-label="Paste from clipboard" @click=${() => this.handlePasteText()}>
                        <svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                            <path
                                d="M200,32H163.74a47.92,47.92,0,0,0-71.48,0H56A16,16,0,0,0,40,48V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V48A16,16,0,0,0,200,32Zm-72,0a32,32,0,0,1,32,32H96A32,32,0,0,1,128,32Zm72,184H56V48H82.75A47.93,47.93,0,0,0,80,64v8a8,8,0,0,0,8,8h80a8,8,0,0,0,8-8V64a47.93,47.93,0,0,0-2.75-16H200Z"
                            />
                        </svg>
                    </button>
                    <button type="button" class="input-send-btn" aria-label="Send message" @click=${() => this.handleSendText()}>
                        <svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                            <path
                                d="M208.49,120.49a12,12,0,0,1-17,0L140,69V216a12,12,0,0,1-24,0V69L64.49,120.49a12,12,0,0,1-17-17l72-72a12,12,0,0,1,17,0l72,72A12,12,0,0,1,208.49,120.49Z"
                            />
                        </svg>
                    </button>
                    ${this._freeTyping ? html`<svg class="free-typing-ring" aria-hidden="true"><rect></rect></svg>` : ''}
                </div>
                <button
                    class="analyze-btn ${this.isAnalyzing ? 'analyzing' : ''}"
                    ?disabled=${this.isAnalyzing}
                    aria-busy=${this.isAnalyzing ? 'true' : 'false'}
                    @click=${this.handleScreenAnswer}
                >
                    <canvas class="analyze-canvas"></canvas>
                    <span class="analyze-btn-content">
                        ${
                            this.isAnalyzing
                                ? html`<span class="analyze-spinner" aria-hidden="true"></span>`
                                : html`<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                      <path
                                          d="M15 1.25C15.3507 1.25 15.6546 1.49305 15.7317 1.83518L16.2704 4.22676C16.6637 5.97278 18.0272 7.33629 19.7732 7.7296L22.1648 8.26833C22.507 8.3454 22.75 8.64929 22.75 9C22.75 9.35071 22.507 9.6546 22.1648 9.73167L19.7732 10.2704C18.0272 10.6637 16.6637 12.0272 16.2704 13.7732L15.7317 16.1648C15.6546 16.507 15.3507 16.75 15 16.75C14.6493 16.75 14.3454 16.507 14.2683 16.1648L13.7296 13.7732C13.3363 12.0272 11.9728 10.6637 10.2268 10.2704L7.83518 9.73167C7.49305 9.6546 7.25 9.35071 7.25 9C7.25 8.64929 7.49305 8.3454 7.83518 8.26833L10.2268 7.7296C11.9728 7.33629 13.3363 5.97278 13.7296 4.22676L14.2683 1.83518C14.3454 1.49305 14.6493 1.25 15 1.25Z"
                                      />
                                      <path
                                          d="M7 11.25C7.35071 11.25 7.6546 11.493 7.73167 11.8352L8.11647 13.5435C8.37923 14.7099 9.29012 15.6208 10.4565 15.8835L12.1648 16.2683C12.507 16.3454 12.75 16.6493 12.75 17C12.75 17.3507 12.507 17.6546 12.1648 17.7317L10.4565 18.1165C9.29012 18.3792 8.37923 19.2901 8.11647 20.4565L7.73167 22.1648C7.6546 22.507 7.35071 22.75 7 22.75C6.64929 22.75 6.3454 22.507 6.26833 22.1648L5.88353 20.4565C5.62077 19.2901 4.70988 18.3792 3.54345 18.1165L1.83518 17.7317C1.49305 17.6546 1.25 17.3507 1.25 17C1.25 16.6493 1.49305 16.3454 1.83518 16.2683L3.54345 15.8835C4.70988 15.6208 5.62077 14.7099 5.88353 13.5435L6.26833 11.8352C6.3454 11.493 6.64929 11.25 7 11.25Z"
                                      />
                                  </svg>`
                        }
                        ${this.isAnalyzing ? 'Analyzing…' : 'Analyze Screen'}
                    </span>
                </button>
            </div>
        `;
    }
}

customElements.define('assistant-view', AssistantView);
