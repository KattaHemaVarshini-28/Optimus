// Rebuild Markdown output using only document-formatting elements. Session text
// cannot introduce executable HTML, event handlers, styles, or remote images.
const allowedTags = new Set([
    'P',
    'BR',
    'STRONG',
    'EM',
    'DEL',
    'H1',
    'H2',
    'H3',
    'H4',
    'H5',
    'H6',
    'UL',
    'OL',
    'LI',
    'BLOCKQUOTE',
    'PRE',
    'CODE',
    'HR',
    'TABLE',
    'THEAD',
    'TBODY',
    'TR',
    'TH',
    'TD',
    'A',
]);
const discardedTags = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'FORM', 'INPUT', 'IMG']);

export function renderMarkdown(content) {
    const text = String(content ?? '');
    const output = document.createElement('div');
    if (!window.marked) {
        output.textContent = text;
        return output.innerHTML;
    }
    const parsed = new DOMParser().parseFromString(
        window.marked.parse(text, { gfm: true, breaks: true, headerIds: false, mangle: false }),
        'text/html'
    );
    function append(node, parent) {
        if (node.nodeType === Node.TEXT_NODE) {
            parent.append(document.createTextNode(node.textContent));
            return;
        }
        if (node.nodeType !== Node.ELEMENT_NODE || discardedTags.has(node.tagName)) return;
        if (!allowedTags.has(node.tagName)) {
            for (const child of node.childNodes) append(child, parent);
            return;
        }
        const element = document.createElement(node.tagName.toLowerCase());
        if (node.tagName === 'A') {
            const href = node.getAttribute('href') || '';
            if (/^https?:\/\//i.test(href)) {
                element.setAttribute('href', href);
                element.setAttribute('rel', 'noopener noreferrer');
            }
        }
        if (node.tagName === 'OL' && /^\d+$/.test(node.getAttribute('start') || '')) element.setAttribute('start', node.getAttribute('start'));
        for (const child of node.childNodes) append(child, element);
        parent.append(element);
    }
    for (const node of parsed.body.childNodes) append(node, output);
    return output.innerHTML;
}
