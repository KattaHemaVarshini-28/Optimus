const fields = [
    ['transparency', 'backgroundTransparency', value => `${Math.round(value * 100)}%`],
    ['font', 'fontSize', value => `${value}px`],
];
window.liveSettings
    .get()
    .then(prefs => {
        if (!prefs) throw new Error();
        const themeButtons = [...document.querySelectorAll('.theme-choice')];
        const applyTheme = theme => {
            document.documentElement.dataset.theme = theme;
            for (const button of themeButtons) button.setAttribute('aria-pressed', String(button.dataset.theme === theme));
        };
        applyTheme(prefs.theme === 'light' ? 'light' : 'dark');
        for (const button of themeButtons) {
            button.disabled = false;
            button.addEventListener('click', async () => {
                for (const choice of themeButtons) choice.disabled = true;
                try {
                    if (!(await window.liveSettings.set('theme', button.dataset.theme))) throw new Error();
                    applyTheme(button.dataset.theme);
                    document.getElementById('status').textContent = '';
                } catch {
                    document.getElementById('status').textContent = 'Could not save. Please try again.';
                } finally {
                    for (const choice of themeButtons) choice.disabled = false;
                }
            });
        }
        const captureButtons = [...document.querySelectorAll('.capture-choice')];
        const applyCapture = mode => {
            for (const button of captureButtons) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
        };
        applyCapture(prefs.captureMode === 'full' ? 'full' : 'select');
        for (const button of captureButtons) {
            button.disabled = false;
            button.addEventListener('click', async () => {
                for (const choice of captureButtons) choice.disabled = true;
                try {
                    if (!(await window.liveSettings.set('captureMode', button.dataset.mode))) throw new Error();
                    applyCapture(button.dataset.mode);
                    document.getElementById('status').textContent = '';
                } catch {
                    document.getElementById('status').textContent = 'Could not save. Please try again.';
                } finally {
                    for (const choice of captureButtons) choice.disabled = false;
                }
            });
        }
        for (const [id, key, format] of fields) {
            const input = document.getElementById(id);
            const output = document.getElementById(`${id}-value`);
            input.value = prefs[key];
            output.textContent = format(Number(input.value));
            input.disabled = false;
            input.addEventListener('input', async () => {
                const value = Number(input.value);
                output.textContent = format(value);
                try {
                    if (!(await window.liveSettings.set(key, value))) throw new Error();
                    document.getElementById('status').textContent = '';
                } catch {
                    document.getElementById('status').textContent = 'Could not save. Please try again.';
                }
            });
        }
    })
    .catch(() => {
        document.getElementById('status').textContent = 'Could not load settings.';
    });
document.getElementById('close').onclick = () => window.liveSettings.close();
document.addEventListener('keydown', event => {
    if (event.key === 'Escape') window.liveSettings.close();
});
