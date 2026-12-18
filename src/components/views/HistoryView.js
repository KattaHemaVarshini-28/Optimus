import { renderMarkdown } from '../markdown.js';
import { brandStyles } from '../brandStyles.js';
import { DEFAULT_DASHBOARD_URL } from '../billingUtils.js';
import { html, css, LitElement } from '../../assets/lit-core-2.7.4.min.js';
import { unifiedPageStyles } from './sharedPageStyles.js';

export class HistoryView extends LitElement {
    static styles = [
        unifiedPageStyles,
        css`
            .image-message button.screenshot-thumbnail,
            .image-message button.screenshot-thumbnail:hover,
            .image-message button.screenshot-thumbnail:active {
                display: block;
                padding: 0;
                border: 0;
                background: transparent;
                cursor: zoom-in;
                min-width: 0;
                min-height: 0;
                transform: none;
                filter: none;
                border-radius: 0;
                box-shadow: none;
            }
            .screenshot-thumbnail img {
                display: block;
                max-width: min(220px, 100%);
                max-height: 140px;
                box-sizing: border-box;
                border: 1px solid var(--neutral-c6c6c6, #c6c6c6);
                object-fit: contain;
                border-radius: 8px;
            }
            .image-viewer {
                position: fixed;
                inset: 0;
                margin: 0;
                padding: 24px;
                width: 100vw;
                height: 100vh;
                max-width: none;
                max-height: none;
                box-sizing: border-box;
                border: 0;
                background: rgba(0, 0, 0, 0.94);
                cursor: zoom-out;
            }
            .image-viewer[open] {
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .image-viewer img {
                max-width: 100%;
                max-height: 100%;
                object-fit: contain;
            }

            .unified-page {
                overflow-y: hidden;
            }

            .unified-wrap {
                height: 100%;
            }

            .search-wrap {
                position: relative;
                max-width: 280px;
            }

            .search-icon {
                position: absolute;
                left: 10px;
                top: 50%;
                transform: translateY(-50%);
                width: 14px;
                height: 14px;
                color: var(--text-muted);
                pointer-events: none;
            }

            .search-wrap .control {
                padding-left: 30px;
            }

            .list-shell {
                overflow: hidden;
                flex: 1;
                display: flex;
                flex-direction: column;
                min-height: 0;
            }

            .sessions-list {
                overflow-y: auto;
                flex: 1;
            }

            .session-card {
                width: 100%;
                border: none;
                border-bottom: 1px solid var(--border);
                background: transparent;
                text-align: left;
                padding: var(--space-sm) var(--space-md);
                cursor: pointer;
                transition: background var(--transition);
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: var(--space-sm);
            }

            .session-card:hover {
                background: var(--bg-hover);
            }

            .session-left {
                display: flex;
                flex-direction: column;
                gap: 2px;
            }

            .session-profile {
                color: var(--text-primary);
                font-size: var(--font-size-sm);
            }

            .session-date {
                color: var(--text-muted);
                font-size: var(--font-size-xs);
            }

            .session-badge {
                color: var(--text-secondary);
                font-size: var(--font-size-xs);
                background: var(--bg-elevated);
                border: 1px solid var(--border);
                border-radius: var(--radius-sm);
                padding: 2px 8px;
                white-space: nowrap;
            }

            .detail-top {
                display: flex;
                align-items: center;
                gap: var(--space-sm);
            }

            .back-btn {
                border: none;
                background: none;
                color: var(--text-muted);
                padding: 0;
                font-size: var(--font-size-sm);
                cursor: pointer;
                display: flex;
                align-items: center;
            }

            .back-btn svg {
                cursor: pointer;
            }

            .back-btn:hover {
                color: var(--text-primary);
            }

            .detail-info {
                color: var(--text-secondary);
                font-size: var(--font-size-sm);
            }

            .tab-row {
                display: flex;
                gap: 6px;
            }

            .tab-btn {
                border: 1px solid var(--border);
                border-radius: var(--radius-sm);
                background: transparent;
                color: var(--text-muted);
                padding: 6px 10px;
                cursor: pointer;
                font-size: var(--font-size-xs);
            }

            .tab-btn:hover {
                color: var(--text-secondary);
            }

            .tab-btn.active {
                color: var(--text-primary);
                border-color: var(--text-secondary);
            }

            .details-scroll {
                overflow-y: auto;
                flex: 1;
                min-height: 0;
                display: flex;
                flex-direction: column;
                gap: var(--space-sm);
                padding: var(--space-sm) 0;
            }

            .message-row {
                display: flex;
            }

            .message-row.user {
                justify-content: flex-end;
            }

            .message-row.ai,
            .message-row.screen {
                justify-content: flex-start;
            }

            .message {
                max-width: 75%;
                border-radius: 16px;
                padding: 8px 12px;
                word-break: break-word;
                user-select: text;
                cursor: text;
                font-size: var(--font-size-sm);
                line-height: 1.45;
            }

            .message-body {
                white-space: pre-wrap;
            }

            .message-meta {
                font-size: 10px;
                margin-top: 4px;
                opacity: 0.5;
            }

            .message-row.user .message {
                background: var(--accent);
                color: var(--bg-app);
                border-bottom-right-radius: 4px;
            }

            .message-row.user .message-meta {
                text-align: right;
            }

            .message-row.ai .message {
                background: var(--bg-elevated);
                color: var(--text-primary);
                border: 1px solid var(--border);
                border-bottom-left-radius: 4px;
            }

            .message-row.screen .message {
                background: var(--bg-elevated);
                color: var(--text-primary);
                border: 1px solid var(--border);
                border-bottom-left-radius: 4px;
            }

            .context-row {
                display: flex;
                align-items: flex-start;
                gap: var(--space-sm);
                padding: var(--space-sm);
                border: 1px solid var(--border);
                border-radius: var(--radius-sm);
                background: var(--bg-elevated);
            }

            .context-key {
                width: 84px;
                color: var(--text-muted);
                font-size: var(--font-size-xs);
                text-transform: uppercase;
                letter-spacing: 0.4px;
                flex-shrink: 0;
            }

            .context-value {
                color: var(--text-primary);
                font-size: var(--font-size-sm);
                line-height: 1.45;
                white-space: pre-wrap;
                word-break: break-word;
                user-select: text;
                cursor: text;
            }

            .empty {
                color: var(--text-muted);
                font-size: var(--font-size-sm);
                display: flex;
                align-items: center;
                justify-content: center;
                min-height: 120px;
                border: 1px dashed var(--border);
                border-radius: var(--radius-sm);
            }
        `,
        css`
            .search-wrap {
                max-width: 360px;
            }
            .search-wrap .control {
                width: 100%;
            }
            .session-card {
                padding: 16px 24px;
            }
            .session-profile {
                font-weight: 500;
            }
            .session-date,
            .message-meta {
                font-family: var(--font-mono);
            }
            .tab-row {
                background: var(--bg-surface);
                padding: 4px;
                border-radius: 99px;
                gap: 4px;
            }
            .tab-btn {
                border: 0;
                border-radius: 99px;
                padding: 8px 16px;
            }
            .tab-btn.active {
                background: var(--bg-app);
                color: var(--accent);
                box-shadow: 0 1px 4px #0002;
            }
            .message {
                border-radius: 18px;
            }
            .empty {
                padding: 48px 24px;
                line-height: 1.6;
            }
        `,
        brandStyles,
        css`
            .surface.list-shell {
                padding: 0;
            }
            button.session-card {
                border-radius: 0;
                border-left: 0;
                border-right: 0;
                border-bottom: 0;
            }
            button.session-card:first-child {
                border-top: 0;
            }

            .detail-top {
                display: flex;
                align-items: center;
                gap: 14px;
                flex-shrink: 0;
            }
            .detail-top .page-title {
                font-size: 28px;
                margin: 0;
                flex: 1;
                min-width: 0;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }
            button.back-btn {
                width: 38px;
                height: 38px;
                min-width: 38px;
                padding: 9px;
                border-radius: 50%;
                flex: none;
            }
            .detail-info {
                margin-left: auto;
                text-align: right;
                font-size: 12px;
                line-height: 1.6;
                color: var(--neutral-666666, #666666);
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
            .segments {
                align-self: flex-start;
                flex-shrink: 0;
            }
            .detail-top .segments {
                margin-left: auto;
                align-self: center;
            }
            .details-scroll {
                gap: 10px;
                padding: 4px 4px 16px;
            }
            .message {
                max-width: min(88%, 860px);
                min-width: 0;
                padding: 10px 14px;
                border-radius: 18px;
                line-height: 1.5;
            }
            .message-row.user .message {
                background: var(--neutral-f1efff, #eef3ff);
                border: 1px solid var(--neutral-e8e5ff, #d4e1ff);
                color: var(--neutral-171717, #171717);
                border-radius: 18px;
                padding: 10px 14px;
            }
            .message-row.ai .message,
            .message-row.screen .message {
                background: transparent;
                border: 0;
                border-radius: 0;
                padding: 0;
                color: var(--text-primary);
            }
            .message-row .message.image-message {
                padding: 0;
                border: 0;
                border-radius: 0;
                background: transparent;
                box-shadow: none;
                overflow: hidden;
            }
            .message-body {
                white-space: normal;
                overflow-wrap: anywhere;
            }
            .message-body * {
                user-select: text;
                cursor: text;
            }
            .message-body > :first-child {
                margin-top: 0;
            }
            .message-body > :last-child {
                margin-bottom: 0;
            }
            .message-body p {
                margin: 0 0 8px;
            }
            .message-body h1,
            .message-body h2,
            .message-body h3,
            .message-body h4 {
                font-family: var(--font);
                font-weight: 600;
                line-height: 1.3;
                margin: 14px 0 8px;
                font-size: 18px;
            }
            .message-body h1 {
                font-size: 22px;
            }
            .message-body ul,
            .message-body ol {
                padding-left: 24px;
                margin: 8px 0;
            }
            .message-body li + li {
                margin-top: 4px;
            }
            .message-body blockquote {
                margin: 16px 0;
                padding: 4px 16px;
                border-left: 3px solid var(--accent);
                color: var(--neutral-666666, #666666);
            }
            .message-body pre {
                overflow-x: auto;
                max-width: 100%;
                padding: 16px;
                border: 1px solid var(--neutral-e2e2e8, #e2e2e8);
                border-radius: 9px;
                background: var(--neutral-f7f7f9, #f7f7f9);
                white-space: pre;
            }
            .message-body code {
                font: 12px/1.6 var(--font-mono);
                background: var(--neutral-f2f2f2, #f2f2f2);
                border-radius: 4px;
                padding: 2px 4px;
            }
            .message-body pre code {
                padding: 0;
                background: none;
            }
            .message-body table {
                display: block;
                max-width: 100%;
                overflow-x: auto;
                border-collapse: collapse;
                margin: 16px 0;
            }
            .message-body th,
            .message-body td {
                padding: 8px 12px;
                border: 1px solid var(--neutral-e2e2e8, #e2e2e8);
                text-align: left;
            }
            .message-body th {
                background: var(--neutral-f7f7f9, #f7f7f9);
            }
            .message-body a[href] {
                color: var(--accent);
                text-decoration: underline;
                cursor: pointer;
            }
            .message-body hr {
                border: 0;
                border-top: 1px solid var(--neutral-e8e8e8, #e8e8e8);
                margin: 20px 0;
            }
            .report-card {
                background: var(--neutral-ffffff, #ffffff);
                border: 1px solid var(--neutral-e2e2e8, #e2e2e8);
                border-radius: 16px;
                padding: 16px 18px;
                display: flex;
                flex-direction: column;
                gap: 12px;
            }
            .report-toolbar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                flex-wrap: wrap;
                padding-bottom: 10px;
                border-bottom: 1px solid var(--neutral-e8e8e8, #e8e8e8);
                font-size: 12px;
                color: var(--neutral-666666, #666666);
            }
            .report-actions {
                display: flex;
                align-items: center;
                gap: 8px;
                flex-wrap: wrap;
            }
            .report-btn {
                border: 1px solid var(--neutral-d0d0d7, #d0d0d7);
                border-radius: 99px;
                background: var(--neutral-ffffff, #ffffff);
                color: var(--neutral-171717, #171717);
                padding: 6px 14px;
                font-size: 12px;
                cursor: pointer;
            }
            .report-btn.primary {
                border: 1px solid #0c2c99;
                background: linear-gradient(180deg, #3569f7 0%, #1648e5 54%, #0d32ad 100%);
                color: #ffffff;
                font-weight: 700;
            }
            :host-context([data-theme='dark']) .report-btn.primary {
                border: 0;
                background: linear-gradient(180deg, #f7ff5c 0%, #e4ff00 54%, #c4dc00 100%);
                color: #03050a;
            }
            .report-empty {
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 10px;
                padding: 36px 20px;
                text-align: center;
                color: var(--neutral-666666, #666666);
                font-size: 13px;
            }
            .report-error {
                color: #b42318;
            }
            @media (max-width: 760px) {
                .detail-top {
                    gap: 10px;
                }
                .detail-top .page-title {
                    font-size: 22px;
                }
                .detail-info {
                    font-size: 11px;
                }
                .message {
                    max-width: 95%;
                    padding: 10px 14px;
                }
            }
        `,
    ];

    static properties = {
        onExternalLink: { type: Function },
        sessions: { type: Array },
        selectedSession: { type: Object },
        selectedSessionId: { type: String },
        loading: { type: Boolean },
        activeTab: { type: String },
        searchQuery: { type: String },
        expandedImage: { state: true },
        _reportLoading: { state: true },
        _reportGenerating: { state: true },
        _reportData: { state: true },
        _reportError: { state: true },
    };

    constructor() {
        super();
        this.onExternalLink = () => {};
        this.sessions = [];
        this.selectedSession = null;
        this.selectedSessionId = null;
        this.loading = true;
        this.activeTab = 'conversation';
        this.searchQuery = '';
        this._reportLoading = false;
        this._reportGenerating = false;
        this._reportData = null;
        this._reportError = '';
        this._reportPollTimer = null;
        this.loadSessions();
    }

    disconnectedCallback() {
        clearTimeout(this._reportPollTimer);
        this._reportPollTimer = null;
        super.disconnectedCallback();
    }

    async loadSessions() {
        try {
            this.loading = true;
            this.sessions = await cheatingDaddy.storage.getAllSessions();
        } catch (error) {
            console.error('Error loading sessions:', error);
            this.sessions = [];
        } finally {
            this.loading = false;
            this.requestUpdate();
        }
    }

    async openSession(sessionId) {
        try {
            clearTimeout(this._reportPollTimer);
            this._reportPollTimer = null;
            const session = await cheatingDaddy.storage.getSession(sessionId);
            if (session) {
                this.selectedSession = session;
                this.selectedSessionId = sessionId;
                this.activeTab = 'conversation';
                this.screenshotImages = {};
                this._reportError = '';
                this._reportLoading = false;
                this._reportGenerating = false;
                this._reportData =
                    session.reportStatus === 'ready' && session.reportMarkdown
                        ? {
                              sessionStatus: 'finished',
                              reportMarkdown: session.reportMarkdown,
                              reportStatus: 'ready',
                              reportGeneratedAt: session.reportGeneratedAt || null,
                              dashboardUrl: cheatingDaddy.dashboardUrl || DEFAULT_DASHBOARD_URL,
                          }
                        : null;
                this.requestUpdate();
                for (const entry of session.screenAnalysisHistory || []) {
                    if (this.selectedSession !== session) break;
                    if (entry.imageFile) await this.loadScreenshot(entry, session);
                }
            }
        } catch (error) {
            console.error('Error loading session:', error);
        }
    }

    closeSession() {
        clearTimeout(this._reportPollTimer);
        this._reportPollTimer = null;
        this.closeImage();
        this.screenshotImages = {};
        this.selectedSession = null;
        this.selectedSessionId = null;
        this.activeTab = 'conversation';
        this._reportData = null;
        this._reportError = '';
        this._reportLoading = false;
        this._reportGenerating = false;
    }

    _isCloudSession(session) {
        return Boolean(session && session.providerMode === 'cloud' && session.backendSessionId);
    }

    async _loadCloudReport(sessionId) {
        if (!sessionId || this._reportLoading) return;
        clearTimeout(this._reportPollTimer);
        this._reportPollTimer = null;
        this._reportLoading = true;
        this._reportError = '';
        try {
            const data = await cheatingDaddy.reports.get(sessionId);
            if (this.selectedSessionId !== sessionId) return;
            this._reportData = data;
            if (data?.reportStatus === 'pending' && this.activeTab === 'report') {
                this._reportPollTimer = setTimeout(() => {
                    if (this.selectedSessionId === sessionId && this.activeTab === 'report') void this._loadCloudReport(sessionId);
                }, 4000);
            }
        } catch (error) {
            if (this.selectedSessionId !== sessionId) return;
            this._reportError = error.message || 'Could not load the AI report.';
        } finally {
            this._reportLoading = false;
        }
    }

    async _generateCloudReport(force = false) {
        const sessionId = this.selectedSessionId;
        if (!sessionId || this._reportGenerating) return;
        clearTimeout(this._reportPollTimer);
        this._reportPollTimer = null;
        this._reportGenerating = true;
        this._reportError = '';
        try {
            const data = await cheatingDaddy.reports.generate(sessionId, force);
            if (this.selectedSessionId !== sessionId) return;
            this._reportData = data;
            if (data?.reportStatus === 'pending' && this.activeTab === 'report') {
                this._reportPollTimer = setTimeout(() => {
                    if (this.selectedSessionId === sessionId && this.activeTab === 'report') void this._loadCloudReport(sessionId);
                }, 4000);
            }
        } catch (error) {
            if (this.selectedSessionId !== sessionId) return;
            this._reportError = error.message || 'Could not generate the AI report.';
        } finally {
            this._reportGenerating = false;
        }
    }

    _openReportTab() {
        this.activeTab = 'report';
        if (this._isCloudSession(this.selectedSession) && !this._reportData?.reportMarkdown && !this._reportLoading) {
            void this._loadCloudReport(this.selectedSessionId);
        }
    }

    handleSearchInput(e) {
        this.searchQuery = e.target.value;
    }

    formatDate(timestamp) {
        const date = new Date(timestamp);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }

    formatTime(timestamp) {
        const date = new Date(timestamp);
        return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    }

    formatTimestamp(timestamp) {
        const date = new Date(timestamp);
        return date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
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

    _getProfileLabel(session) {
        if (session.profile) {
            const names = this.getProfileNames();
            return names[session.profile] || session.profile;
        }
        return 'Session';
    }

    getSessionPreview(session) {
        const parts = [];
        if (session.messageCount > 0) parts.push(`${session.messageCount} messages`);
        if (session.screenAnalysisCount > 0) parts.push(`${session.screenAnalysisCount} screen`);
        if (session.profile) {
            const profileNames = this.getProfileNames();
            parts.push(profileNames[session.profile] || session.profile);
        }
        return parts.length > 0 ? parts.join(' · ') : 'Empty session';
    }

    getFilteredSessions() {
        if (!this.searchQuery.trim()) return this.sessions;
        const q = this.searchQuery.toLowerCase();
        return this.sessions.filter(session => {
            const preview = this.getSessionPreview(session).toLowerCase();
            const date = this.formatDate(session.createdAt).toLowerCase();
            return (session.title || '').toLowerCase().includes(q) || preview.includes(q) || date.includes(q);
        });
    }

    collectConversation(session) {
        const messages = [];
        const history = session.conversationHistory || [];
        history.forEach(turn => {
            if (turn.transcription) messages.push({ type: 'user', content: turn.transcription, timestamp: turn.timestamp });
            if (turn.ai_response) messages.push({ type: 'ai', content: turn.ai_response, timestamp: turn.timestamp });
        });
        for (const entry of session.screenAnalysisHistory || []) {
            if (entry.imageFile) messages.push({ type: 'user', content: '', timestamp: entry.timestamp, screenshot: entry });
            if (entry.response)
                messages.push({
                    type: 'ai',
                    content: entry.response,
                    timestamp: entry.completedAt || entry.timestamp,
                });
            else if (entry.status === 'failed')
                messages.push({ type: 'ai', content: entry.error || 'Screen analysis failed.', timestamp: entry.timestamp });
        }
        return messages.sort((a, b) => a.timestamp - b.timestamp);
    }

    async loadScreenshot(entry, session) {
        let image = null;
        try {
            image = await window.require('electron').ipcRenderer.invoke('history-screenshot', session.sessionId, entry.id);
        } catch {
            /* Missing local images do not interrupt session history. */
        }
        if (this.selectedSession !== session) return;
        this.screenshotImages[entry.id] = image || '';
        this.requestUpdate();
    }

    async openImage(image) {
        this.expandedImage = image;
        await this.updateComplete;
        this.renderRoot.querySelector('.image-viewer').showModal();
    }

    closeImage() {
        this.renderRoot.querySelector('.image-viewer')?.close();
        this.expandedImage = '';
    }

    renderScreenshot(entry) {
        if (!entry?.imageFile) return '';
        const image = this.screenshotImages?.[entry.id];
        if (!image) return html`<span>${image === '' ? 'Image unavailable' : 'Loading image…'}</span>`;
        return html`<button class="screenshot-thumbnail" aria-label="Expand image" @click=${() => this.openImage(image)}>
            <img src=${image} alt="Captured screen" />
        </button>`;
    }

    handleMarkdownLink(event) {
        const link = event.target.closest('a');
        if (!link) return;
        event.preventDefault();
        const href = link.getAttribute('href');
        if (href && /^https?:\/\//i.test(href) && window.require) window.require('electron').ipcRenderer.invoke('open-external', href);
    }

    renderReportTab() {
        const dashboardUrl = this._reportData?.dashboardUrl || cheatingDaddy.dashboardUrl || DEFAULT_DASHBOARD_URL;
        if (this._reportLoading && !this._reportData) return html`<div class="report-empty">Loading AI report…</div>`;
        if (this._reportError) {
            return html`
                <div class="report-empty">
                    <div class="report-error" role="alert">${this._reportError}</div>
                    <div class="report-actions">
                        <button
                            type="button"
                            class="report-btn primary"
                            ?disabled=${this._reportLoading || this._reportGenerating}
                            @click=${() => this._loadCloudReport(this.selectedSessionId)}
                        >
                            Retry
                        </button>
                        <button type="button" class="report-btn" @click=${() => this.onExternalLink?.(dashboardUrl)}>Open on Web</button>
                    </div>
                </div>
            `;
        }
        if (this._reportData?.reportStatus === 'ready' && this._reportData.reportMarkdown) {
            const generatedLabel = this._reportData.reportGeneratedAt
                ? `Generated ${this.formatTimestamp(this._reportData.reportGeneratedAt * 1000)}`
                : 'AI Session Report';
            return html`
                <div class="report-card">
                    <div class="report-toolbar">
                        <span>${generatedLabel}</span>
                        <div class="report-actions">
                            <button
                                type="button"
                                class="report-btn"
                                ?disabled=${this._reportGenerating}
                                @click=${() => this._generateCloudReport(true)}
                            >
                                ${this._reportGenerating ? 'Regenerating…' : 'Regenerate'}
                            </button>
                            <button type="button" class="report-btn" @click=${() => this.onExternalLink?.(dashboardUrl)}>Open on Web</button>
                        </div>
                    </div>
                    <div
                        class="message-body"
                        .innerHTML=${renderMarkdown(this._reportData.reportMarkdown)}
                        @click=${this.handleMarkdownLink}
                    ></div>
                </div>
            `;
        }
        if (this._reportData?.reportStatus === 'pending' || this._reportGenerating) {
            return html`
                <div class="report-empty">
                    <div>Generating AI session report…</div>
                    <div class="report-actions">
                        <button
                            type="button"
                            class="report-btn"
                            ?disabled=${this._reportLoading}
                            @click=${() => this._loadCloudReport(this.selectedSessionId)}
                        >
                            Refresh
                        </button>
                        <button type="button" class="report-btn" @click=${() => this.onExternalLink?.(dashboardUrl)}>Open on Web</button>
                    </div>
                </div>
            `;
        }
        return html`
            <div class="report-empty">
                <div>
                    ${this._reportData?.reportStatus === 'failed'
                        ? 'Previous report generation failed. Try generating it again.'
                        : 'No AI report generated for this session yet.'}
                </div>
                <div class="report-actions">
                    <button
                        type="button"
                        class="report-btn primary"
                        ?disabled=${this._reportGenerating}
                        @click=${() => this._generateCloudReport(false)}
                    >
                        ${this._reportGenerating ? 'Generating…' : 'Generate AI Report'}
                    </button>
                    <button type="button" class="report-btn" @click=${() => this.onExternalLink?.(dashboardUrl)}>Open on Web</button>
                </div>
            </div>
        `;
    }

    renderTabContent() {
        if (!this.selectedSession) return html`<div class="empty">Select a session.</div>`;

        if (this.activeTab === 'conversation') {
            const messages = this.collectConversation(this.selectedSession);
            if (!messages.length) return html`<div class="empty">No conversation data.</div>`;
            return messages.map(
                msg => html`
                    <div class="message-row ${msg.type}">
                        <div class="message ${msg.screenshot ? 'image-message' : ''}">
                            ${this.renderScreenshot(msg.screenshot)}
                            ${msg.content ? html`<div class="message-body" .innerHTML=${renderMarkdown(msg.content)} @click=${this.handleMarkdownLink}></div>` : ''}
                        </div>
                    </div>
                `
            );
        }

        if (this.activeTab === 'report') {
            return this.renderReportTab();
        }

        const profile = this.selectedSession.profile;
        const prompt = this.selectedSession.customPrompt;

        return html`
            <div class="context-row">
                <span class="context-key">Date & time</span>
                <span class="context-value"
                    >${this.formatDate(this.selectedSession.createdAt)} · ${this.formatTime(this.selectedSession.createdAt)}</span
                >
            </div>
            ${
                profile
                    ? html`
                          <div class="context-row">
                              <span class="context-key">Profile</span>
                              <span class="context-value">${this.getProfileNames()[profile] || profile}</span>
                          </div>
                      `
                    : ''
            }
            ${
                prompt
                    ? html`
                          <div class="context-row">
                              <span class="context-key">Prompt</span>
                              <span class="context-value">${prompt}</span>
                          </div>
                      `
                    : ''
            }
        `;
    }

    renderListView() {
        const filteredSessions = this.getFilteredSessions();
        return html`
            <div class="search-wrap">
                <svg class="search-icon" width="2" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                    <path
                        d="M229.66,218.34l-50.07-50.06a88.11,88.11,0,1,0-11.31,11.31l50.06,50.07a8,8,0,0,0,11.32-11.32ZM40,112a72,72,0,1,1,72,72A72.08,72.08,0,0,1,40,112Z"
                    />
                </svg>
                <input class="control" type="text" placeholder="Search sessions..." .value=${this.searchQuery} @input=${this.handleSearchInput} />
            </div>

            <section class="surface list-shell">
                <div class="sessions-list">
                    ${this.loading ? html`<div class="empty" style="margin:var(--space-md);">Loading sessions...</div>` : ''}
                    ${!this.loading && filteredSessions.length === 0 ? html`<div class="empty" style="margin:var(--space-md);">No matching sessions.</div>` : ''}
                    ${
                        !this.loading
                            ? filteredSessions.map(
                                  session => html`
                                      <button class="session-card" @click=${() => this.openSession(session.sessionId)}>
                                          <div class="session-left">
                                              <span class="session-profile">${session.title || this._getProfileLabel(session)}</span>
                                              <span class="session-date"
                                                  >${this.formatDate(session.createdAt)} · ${this.formatTime(session.createdAt)}</span
                                              >
                                          </div>
                                          ${session.messageCount > 0 ? html`<span class="session-badge">${session.messageCount}</span>` : ''}
                                      </button>
                                  `
                              )
                            : ''
                    }
                </div>
            </section>
        `;
    }

    renderDetailView() {
        const conversationCount = this.collectConversation(this.selectedSession).length;

        return html`
            <div class="detail-top">
                <button class="icon-button back-btn" @click=${this.closeSession} aria-label="Back to history" title="Back to history">
                    <svg width="20" height="20" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
                        <path
                            d="M224,128a8,8,0,0,1-8,8H59.31l58.35,58.34a8,8,0,0,1-11.32,11.32l-72-72a8,8,0,0,1,0-11.32l72-72a8,8,0,0,1,11.32,11.32L59.31,120H216A8,8,0,0,1,224,128Z"
                        />
                    </svg>
                </button>
                <div class="page-title" title=${this.selectedSession.title || 'Session Detail'}>
                    ${this.selectedSession.title || 'Session Detail'}
                </div>
                <div class="segments" role="group" aria-label="Session content">
                    <button
                        class="brand-segment"
                        aria-pressed=${this.activeTab === 'conversation'}
                        @click=${() => {
                            this.activeTab = 'conversation';
                        }}
                    >
                        Conversation (${conversationCount})
                    </button>
                    ${this._isCloudSession(this.selectedSession)
                        ? html`
                              <button class="brand-segment" aria-pressed=${this.activeTab === 'report'} @click=${() => this._openReportTab()}>
                                  AI Report
                              </button>
                          `
                        : ''}
                    <button
                        class="brand-segment"
                        aria-pressed=${this.activeTab === 'context'}
                        @click=${() => {
                            this.activeTab = 'context';
                        }}
                    >
                        Context
                    </button>
                </div>
            </div>
            <section class="details-scroll">${this.renderTabContent()}</section>
        `;
    }

    render() {
        return html`
            <dialog
                class="image-viewer"
                aria-label="Expanded image; click anywhere or press Escape to close"
                @click=${this.closeImage}
                @cancel=${this.closeImage}
            >
                ${this.expandedImage ? html`<img src=${this.expandedImage} alt="Captured screen" />` : ''}
            </dialog>
            <div class="unified-page">
                <div class="unified-wrap">${this.selectedSession ? this.renderDetailView() : this.renderListView()}</div>
            </div>
        `;
    }
}

customElements.define('history-view', HistoryView);
