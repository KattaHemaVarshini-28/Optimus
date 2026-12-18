const path = require('path');
const { spawn } = require('child_process');

function probeSystemAudio(binary, spawnProcess = spawn, timeoutMs = 8000) {
    return new Promise(resolve => {
        let child,
            timer,
            finished = false;
        const finish = ok => {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            child?.kill();
            resolve(ok);
        };
        try {
            child = spawnProcess(binary, [], { stdio: ['ignore', 'pipe', 'pipe'] });
            timer = setTimeout(() => finish(false), timeoutMs);
            // Only check that PCM bytes arrive. Never retain, log, or transmit them.
            child.stdout.on('data', bytes => {
                if (bytes.length) finish(true);
            });
            child.stderr.on('data', () => {});
            child.on('error', () => finish(false));
            child.on('close', () => finish(false));
        } catch {
            finish(false);
        }
    });
}
function setupOnboardingIpc({ ipcMain, app, systemPreferences, desktopCapturer, shell, getMainWindow, storage }) {
    const trustedUrl = require('url').pathToFileURL(path.join(__dirname, '../index.html')).href;
    let checkingAudio;
    const handlers = {
        status: () => ({
            mac: process.platform === 'darwin',
            microphone:
                process.platform === 'darwin' || process.platform === 'win32' ? systemPreferences.getMediaAccessStatus('microphone') : 'unknown',
            screen: process.platform === 'darwin' ? systemPreferences.getMediaAccessStatus('screen') : 'unknown',
        }),
        microphone: async () => {
            if (process.platform === 'win32') {
                await shell.openExternal('ms-settings:privacy-microphone');
                return false;
            }
            if (process.platform !== 'darwin') return false;
            if (systemPreferences.getMediaAccessStatus('microphone') === 'denied') {
                await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone');
                return false;
            }
            return systemPreferences.askForMediaAccess('microphone');
        },
        screen: async () => {
            if (process.platform !== 'darwin') return;
            storage.updateConfig('onboardingState', { ...storage.getConfig().onboardingState, step: 1, screenRequested: true });
            await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } }).catch(() => {});
            if (systemPreferences.getMediaAccessStatus('screen') !== 'granted') {
                await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture');
            }
        },
        'screen-access': async () => {
            if (process.platform !== 'darwin') return;
            await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } }).catch(() => {});
            if (systemPreferences.getMediaAccessStatus('screen') !== 'granted') {
                await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture');
            }
        },
        audio: async () => {
            if (process.platform !== 'darwin') return false;
            const binary = app.isPackaged ? path.join(process.resourcesPath, 'SystemAudioDump') : path.join(__dirname, '../assets/SystemAudioDump');
            if (!checkingAudio)
                checkingAudio = probeSystemAudio(binary).finally(() => {
                    checkingAudio = undefined;
                });
            return checkingAudio;
        },
        restart: () => {
            storage.updateConfig('onboardingState', { ...storage.getConfig().onboardingState, step: 1 });
            app.relaunch();
            app.quit();
        },
    };
    for (const [name, handler] of Object.entries(handlers))
        ipcMain.handle(`onboarding:${name}`, event => {
            const window = getMainWindow();
            if (
                !window ||
                event.sender !== window.webContents ||
                event.senderFrame !== window.webContents.mainFrame ||
                event.senderFrame.url !== trustedUrl
            ) {
                throw new Error('Untrusted onboarding request.');
            }
            return handler();
        });
}
module.exports = { setupOnboardingIpc, probeSystemAudio };
