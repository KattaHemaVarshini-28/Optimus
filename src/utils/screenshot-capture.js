const { desktopCapturer, screen } = require('electron');

const MAX_SIDE = 1920; // Enough for the answer model to read text, without slow uploads.

// Takes the whole screen our window is on, at full resolution. The window is deliberately not hidden first:
// on Windows, hiding and showing it can make it a black box in captures instead of being left out of them.
async function captureScreen(main) {
    const display = screen.getDisplayMatching(main.getBounds());
    const sources = await desktopCapturer
        .getSources({
            types: ['screen'],
            thumbnailSize: {
                width: Math.round(display.size.width * display.scaleFactor),
                height: Math.round(display.size.height * display.scaleFactor),
            },
        })
        .catch(() => []);
    const source = sources.find(s => s.display_id === String(display.id)) || sources[0] || null;
    if (!source || source.thumbnail.isEmpty()) throw new Error('Could not capture this display. Check screen recording permissions.');
    return source.thumbnail;
}

/** Cuts out an area, given as fractions (0–1) of the image, and encodes it for upload. */
function cropScreenshot(image, area, { maxSide = MAX_SIDE, quality = 85 } = {}) {
    const size = image.getSize();
    const x = Math.min(size.width - 1, Math.round(area.x * size.width));
    const y = Math.min(size.height - 1, Math.round(area.y * size.height));
    const width = Math.max(1, Math.min(size.width - x, Math.round(area.width * size.width)));
    const height = Math.max(1, Math.min(size.height - y, Math.round(area.height * size.height)));
    let result = image.crop({ x, y, width, height });
    const scale = maxSide / Math.max(width, height);
    if (scale < 1)
        result = result.resize({
            width: Math.max(1, Math.round(width * scale)),
            height: Math.max(1, Math.round(height * scale)),
            quality: 'best',
        });
    return { bytes: result.toJPEG(quality), mime: 'image/jpeg' };
}
module.exports = { captureScreen, cropScreenshot };
