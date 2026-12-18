import { css } from '../assets/lit-core-2.7.4.min.js';

// Shared desktop interpretation of /cheating-daddy-brand: compact typography,
// quiet surfaces, recessed fields, raised actions, and no positional feedback.
export const brandStyles = css`
    :host {
        color: var(--text-primary);
        font-family: var(--font);
    }
    *,
    *::before,
    *::after {
        box-sizing: border-box;
    }
    button,
    input,
    select,
    textarea {
        font-family: var(--font);
    }
    button,
    a,
    summary,
    select {
        cursor: pointer;
    }
    button:disabled {
        cursor: default;
        opacity: 0.5;
    }
    button:focus-visible,
    a:focus-visible,
    summary:focus-visible,
    input:focus-visible,
    select:focus-visible,
    textarea:focus-visible {
        outline: 2px solid var(--brand-action);
        outline-offset: 3px;
    }
    input,
    textarea {
        user-select: text;
        cursor: text;
    }
    input[type='checkbox'],
    input[type='range'] {
        accent-color: var(--brand-action);
        cursor: pointer;
    }
    .page-title,
    .slide-title {
        font-family: var(--font-heading);
        font-size: clamp(28px, 3.2vw, 40px);
        font-weight: 400;
        letter-spacing: -0.045em;
        line-height: 1.12;
    }
    .page-subtitle {
        line-height: 1.6;
        color: var(--text-muted);
    }
    .surface,
    .list-shell {
        border-radius: 18px;
    }
    .surface {
        padding: 24px;
    }
    .surface-title {
        font-weight: 500;
        font-size: 17px;
        letter-spacing: -0.02em;
    }
    input:not([type='checkbox']):not([type='range']),
    textarea,
    select {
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
    textarea:focus,
    select:focus {
        outline: none;
        border-color: var(--accent);
        box-shadow:
            inset 0 2px 4px #1717170e,
            0 0 0 3px rgba(22, 72, 229, 0.14);
    }
    select.control {
        background: linear-gradient(var(--neutral-ededf1, #ededf1), var(--neutral-fafafb, #fafafb) 45%);
        appearance: auto;
        width: 100%;
        min-height: 40px;
    }
    input[type='range'] {
        appearance: none;
        width: 100%;
        height: 8px;
        margin: 12px 0 0;
        border: 1px solid var(--neutral-cccbd5, #cccbd5);
        border-radius: 99px;
        background: linear-gradient(var(--neutral-d9d8e1, #d9d8e1), var(--neutral-ededf2, #ededf2));
        box-shadow: inset 0 1px 3px #17171715;
        cursor: pointer;
    }
    input[type='range']::-webkit-slider-thumb {
        appearance: none;
        width: 24px;
        height: 24px;
        border-radius: 50%;
        border: 1px solid #0d32ad;
        background: linear-gradient(180deg, #3b6ff8 0%, #1648e5 54%, #0d32ad 100%);
        box-shadow:
            inset 0 1px rgba(255, 255, 255, 0.55),
            0 2px 4px rgba(13, 50, 173, 0.35);
    }
    input[type='range']::-moz-range-thumb {
        width: 22px;
        height: 22px;
        border-radius: 50%;
        border: 1px solid #0d32ad;
        background: linear-gradient(180deg, #3b6ff8 0%, #1648e5 54%, #0d32ad 100%);
        box-shadow:
            inset 0 1px rgba(255, 255, 255, 0.55),
            0 2px 4px rgba(13, 50, 173, 0.35);
    }
    .form-label {
        font-size: 13px;
        text-transform: none;
        letter-spacing: 0;
    }
    .key,
    kbd,
    .chip {
        font-family: var(--font-mono);
        border-radius: 6px;
    }
    .key,
    kbd {
        background: linear-gradient(var(--neutral-ffffff, #ffffff), var(--neutral-ededf1, #ededf1));
        border: 1px solid var(--neutral-d0d0d8, #d0d0d8);
        border-bottom-width: 3px;
        box-shadow:
            inset 0 1px #fff,
            0 2px 3px #17171712;
    }
    .pill,
    .session-badge {
        border-radius: 99px;
    }
    button:not(.traffic-light):where(:not(.session-card):not(.brand-segment)) {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        border-radius: 999px;
        padding: 11px 18px;
        font-size: 13px;
        font-weight: 600;
        --top: var(--neutral-ffffff, #ffffff);
        --mid: var(--neutral-f4f4f4, #f4f4f4);
        --bottom: var(--neutral-dedede, #dedede);
        background: linear-gradient(180deg, var(--top) 0%, var(--mid) 48%, var(--bottom) 51%, var(--mid) 100%);
        border: 1px solid var(--neutral-c6c6c6, #c6c6c6);
        color: var(--neutral-171717, #171717);
        box-shadow:
            inset 0 1px 0 #ffffffc9,
            inset 0 -1px 1px #00000012,
            0 2px 2px #00000012,
            0 5px 10px -5px #00000030;
        text-shadow: 0 1px 0 #ffffffb3;
        transition: filter 0.15s;
        cursor: pointer;
    }
    button:not(.traffic-light):where(:not(.session-card):not(.brand-segment)):hover:not(:disabled) {
        filter: brightness(1.035);
    }
    button:not(.traffic-light):where(:not(.session-card):not(.brand-segment)):active:not(:disabled) {
        filter: brightness(0.97);
    }
    button.btn-primary,
    button.start-button,
    button.analyze-btn,
    button.update-btn,
    button.update-button {
        --top: #3569f7;
        --mid: #1648e5;
        --bottom: #0d32ad;
        color: #ffffff;
        border: 1px solid #0c2c99;
        font-weight: 700;
        text-shadow: 0 -1px 1px rgba(6, 21, 88, 0.45);
        background: linear-gradient(180deg, #3569f7 0%, #1648e5 54%, #0d32ad 100%);
        box-shadow:
            inset 0 1px 0 rgba(255, 255, 255, 0.42),
            0 6px 20px -4px rgba(22, 72, 229, 0.52);
    }
    button.danger-button {
        color: #b42318;
        border-color: #d4b4b0;
    }
    button:disabled {
        opacity: 0.5;
        cursor: default;
    }
    button.icon-button,
    button.nav-btn,
    button.live-bar-back {
        width: 38px;
        height: 38px;
        padding: 9px;
        flex-shrink: 0;
        border: 1px solid var(--neutral-cfcfd7, #cfcfd7);
        background: linear-gradient(var(--neutral-ffffff, #ffffff), var(--neutral-eeeef2, #eeeef2));
        box-shadow:
            inset 0 1px #fff,
            0 2px 3px #1717170c;
        color: var(--neutral-333333, #333333);
    }
    button.icon-button svg,
    button.nav-btn svg,
    button.live-bar-back svg {
        width: 18px;
        height: 18px;
    }
    .tab-row {
        padding: 5px;
        border: 1px solid var(--neutral-d0d0d7, #d0d0d7);
        background: linear-gradient(var(--neutral-dedee3, #dedee3), var(--neutral-ededf0, #ededf0));
        box-shadow:
            inset 0 2px 4px #17171716,
            0 1px #fff;
        border-radius: 22px;
    }
    button.session-card {
        background: linear-gradient(var(--neutral-ffffff, #ffffff), var(--neutral-fafafa, #fafafa));
        border: 1px solid var(--neutral-e2e2e8, #e2e2e8);
        border-radius: 18px;
        box-shadow:
            inset 0 1px #fff,
            0 2px 3px #1717170c;
    }
    button.session-card:hover {
        border-color: var(--neutral-c5c5d0, #c5c5d0);
        background: var(--neutral-faf9ff, #faf9ff);
    }
    button.tab-btn {
        background: transparent;
        border: 1px solid transparent;
        box-shadow: none;
        text-shadow: none;
        font-weight: 400;
    }
    button.tab-btn.active {
        background: linear-gradient(
            var(--neutral-ffffff, #ffffff) 0%,
            var(--neutral-f7f7f9, #f7f7f9) 48%,
            var(--neutral-e5e5eb, #e5e5eb) 51%,
            var(--neutral-f5f5f8, #f5f5f8) 100%
        );
        border-color: var(--neutral-c5c5d0, #c5c5d0);
        box-shadow:
            inset 0 1px #fff,
            0 2px 3px #17171712;
        color: var(--accent);
    }
    .live-bar {
        min-height: 56px;
    }
    .input-bar-inner {
        background: linear-gradient(var(--neutral-ededf1, #ededf1), var(--neutral-fafafb, #fafafb) 45%);
        border: 1px solid var(--neutral-cacad3, #cacad3);
        box-shadow:
            inset 0 2px 4px #1717170e,
            0 1px #fff;
        border-radius: 9px;
    }
    .search-wrap input.control {
        padding-left: 34px;
    }
    .input-bar-inner input[type='text'] {
        background: transparent;
        border: 0;
        box-shadow: none;
    }
    .surface {
        background: var(--neutral-ffffff, #ffffff);
        border: 1px solid var(--neutral-e2e2e8, #e2e2e8);
        border-radius: 18px;
        padding: 24px;
    }
    .surface > .surface-title {
        display: block;
        font: 500 14px var(--font);
        padding: 18px 24px;
        margin: -24px -24px 24px;
        border-bottom: 1px solid var(--neutral-e8e8ed, #e8e8ed);
        background: linear-gradient(var(--neutral-ffffff, #ffffff), var(--neutral-f7f7f9, #f7f7f9));
        box-shadow: inset 0 1px #fff;
        border-radius: 18px 18px 0 0;
    }
    .form-group {
        flex-direction: column;
        align-items: stretch;
        gap: 7px;
    }
    .form-label {
        white-space: normal;
    }
    .form-group .control {
        width: 100%;
    }
    .slider-wrap {
        padding-bottom: 12px;
    }
    .unified-page {
        padding: 32px;
    }
    .unified-wrap {
        gap: 24px;
    }
    .form-grid {
        gap: 16px;
    }
    .surface-subtitle,
    .form-help {
        line-height: 1.6;
    }
    .brand-icon {
        display: inline-block;
        width: 16px;
        height: 16px;
        vertical-align: middle;
    }
    ::-webkit-scrollbar {
        width: 6px;
        height: 6px;
    }
    ::-webkit-scrollbar-thumb {
        background: var(--border-strong);
        border-radius: 99px;
    }
    @media (max-width: 640px) {
        .unified-page {
            padding: 24px 16px;
        }
        .surface {
            padding: 24px;
        }
        .form-group {
            flex-wrap: wrap;
        }
        .control {
            max-width: 100%;
        }
    }
    /* Dark controls use low-intensity highlights and dark cast shadows. */
    :host-context([data-theme='dark']) button,
    :host-context([data-theme='dark']) input,
    :host-context([data-theme='dark']) select,
    :host-context([data-theme='dark']) textarea,
    :host-context([data-theme='dark']) kbd {
        text-shadow: none;
    }
    :host-context([data-theme='dark']) button:where(:not(.traffic-light):not(.brand-segment):not(.tab-btn)) {
        background: linear-gradient(180deg, #1f1f23, #18181b 55%, #131316);
        border-color: #2c2c32;
        color: #ededed;
        box-shadow:
            inset 0 1px 0 #ffffff0d,
            inset 0 -1px 0 #00000040,
            0 2px 3px #00000045;
    }
    :host-context([data-theme='dark']) button:hover:not(:disabled):not(.traffic-light) {
        filter: brightness(1.14);
    }
    :host-context([data-theme='dark']) button:active:not(:disabled):not(.traffic-light) {
        filter: brightness(0.96);
        box-shadow: inset 0 2px 3px #00000050;
    }
    :host-context([data-theme='dark']) button:is(.btn-primary, .start-button, .analyze-btn, .update-btn, .update-button) {
        background: linear-gradient(180deg, #f7ff5c 0%, #e4ff00 54%, #c4dc00 100%);
        border: 0;
        color: #03050a;
        font-weight: 700;
        box-shadow:
            inset 0 1px 0 rgba(255, 255, 255, 0.7),
            0 0 24px -6px rgba(228, 255, 0, 0.7);
    }
    :host-context([data-theme='dark']) button.danger-button {
        color: var(--danger);
        border-color: #5c312d;
    }
    :host-context([data-theme='dark']) input:not([type='checkbox']):not([type='range']),
    :host-context([data-theme='dark']) select,
    :host-context([data-theme='dark']) textarea,
    :host-context([data-theme='dark']) .input-bar-inner {
        background: linear-gradient(180deg, #0c0c0e, #131316);
        border-color: #2c2c32;
        color: #ededed;
        box-shadow:
            inset 0 2px 3px #00000055,
            0 1px 0 #ffffff05;
    }
    :host-context([data-theme='dark']) input::placeholder,
    :host-context([data-theme='dark']) textarea::placeholder {
        color: #8a8a94;
    }
    :host-context([data-theme='dark']) :is(input, select, textarea):focus-visible,
    :host-context([data-theme='dark']) button:focus-visible {
        outline: 2px solid #e4ff00;
        outline-offset: 3px;
    }
    :host-context([data-theme='dark']) .input-bar-inner input[type='text'] {
        background: transparent;
        border: 0;
        box-shadow: none;
    }
    :host-context([data-theme='dark']) :is(.segments, .tab-row) {
        background: linear-gradient(#0d0d0f, #141417);
        border-color: #242429;
        box-shadow: inset 0 2px 3px #00000045;
    }
    :host-context([data-theme='dark']) :is(.segments button, button.tab-btn) {
        background: transparent;
        box-shadow: none;
        border-color: transparent;
        color: #9e9ea8;
    }
    :host-context([data-theme='dark']) :is(.segments button[aria-pressed='true'], button.tab-btn.active) {
        background: linear-gradient(#222227, #1a1a1e);
        border-color: #32323a;
        color: #e4ff00;
        box-shadow:
            inset 0 1px #ffffff0a,
            0 2px 3px #00000045;
        text-shadow: none;
    }
    :host-context([data-theme='dark']) :is(.surface, button.session-card) {
        background: #121215;
        border-color: #222227;
        box-shadow: 0 2px 6px #00000033;
    }
    :host-context([data-theme='dark']) .surface > .surface-title {
        background: linear-gradient(#17171b, #141417);
        border-color: #212126;
        box-shadow: inset 0 1px #ffffff06;
    }
    :host-context([data-theme='dark']) :is(.key, kbd) {
        background: linear-gradient(#1f1f23, #161619);
        border-color: #2e2e34;
        box-shadow:
            inset 0 1px #ffffff0a,
            0 2px 2px #00000045;
    }
    :host-context([data-theme='dark']) input[type='range'] {
        background: linear-gradient(#0b0b0d, #151518);
        border-color: #2b2b31;
        box-shadow: inset 0 1px 3px #00000066;
    }
    :host-context([data-theme='dark']) input[type='range']::-webkit-slider-thumb {
        background: linear-gradient(180deg, #f7ff5c 0%, #e4ff00 54%, #c4dc00 100%);
        border-color: #b8ce00;
        box-shadow:
            inset 0 1px rgba(255, 255, 255, 0.7),
            0 2px 4px #00000066;
    }
    @media (prefers-reduced-motion: reduce) {
        *,
        *::before,
        *::after {
            animation: none !important;
            transition: none !important;
            scroll-behavior: auto !important;
        }
    }
`;
