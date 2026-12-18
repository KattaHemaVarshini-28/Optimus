const stage = document.getElementById('stage');
const frame = document.getElementById('frame');
const shot = document.getElementById('shot');
const selection = document.getElementById('selection');
const capture = document.getElementById('capture');
const WHOLE_SCREEN = { x: 0, y: 0, width: 1, height: 1 };
const MIN_DRAG = 8; // Pixels. Anything smaller is a click, which clears the selection.

let start = null;
let area = null; // Fractions of the image, so it maps directly onto the full-size capture.

const fitImage = () => {
    const scale = Math.min(stage.clientWidth / shot.naturalWidth, stage.clientHeight / shot.naturalHeight);
    frame.style.width = `${shot.naturalWidth * scale}px`;
    frame.style.height = `${shot.naturalHeight * scale}px`;
};
const point = event => {
    const box = frame.getBoundingClientRect();
    return {
        x: Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)),
        y: Math.max(0, Math.min(1, (event.clientY - box.top) / box.height)),
    };
};
const setArea = next => {
    area = next;
    selection.hidden = !area;
    if (!area) return;
    selection.style.left = `${area.x * 100}%`;
    selection.style.top = `${area.y * 100}%`;
    selection.style.width = `${area.width * 100}%`;
    selection.style.height = `${area.height * 100}%`;
};

stage.addEventListener('pointerdown', event => {
    if (event.button !== 0 || capture.disabled) return;
    start = point(event);
    setArea(null);
    stage.setPointerCapture(event.pointerId);
});
const extendTo = event => {
    const end = point(event);
    setArea({
        x: Math.min(start.x, end.x),
        y: Math.min(start.y, end.y),
        width: Math.abs(end.x - start.x),
        height: Math.abs(end.y - start.y),
    });
};
stage.addEventListener('pointermove', event => {
    if (start) extendTo(event);
});
stage.addEventListener('pointerup', event => {
    if (!start) return;
    extendTo(event);
    start = null;
    if (area.width * frame.clientWidth < MIN_DRAG || area.height * frame.clientHeight < MIN_DRAG) setArea(null);
});
stage.addEventListener('pointercancel', () => {
    start = null;
    setArea(null);
});

const cancel = () => window.screenshotPicker.done(null);
const confirm = () => {
    if (!start && !capture.disabled) window.screenshotPicker.done(area || WHOLE_SCREEN);
};
document.getElementById('cancel').onclick = cancel;
capture.onclick = confirm;
document.addEventListener('keydown', event => {
    if (event.key === 'Escape') cancel();
    // A focused button already handles Enter itself.
    if (event.key === 'Enter' && !event.target.closest('button')) confirm();
});
window.addEventListener('resize', () => {
    if (!frame.hidden) fitImage();
});

window.screenshotPicker
    .get()
    .then(async data => {
        if (!data) throw new Error();
        document.documentElement.dataset.theme = data.theme;
        shot.src = URL.createObjectURL(new Blob([data.jpeg], { type: 'image/jpeg' }));
        await shot.decode();
        fitImage();
        frame.hidden = false;
        capture.disabled = false;
    })
    .catch(() => {
        document.getElementById('hint').textContent = 'Could not load the screenshot. Cancel and try again.';
    });
