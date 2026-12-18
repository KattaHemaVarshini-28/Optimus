const list = document.getElementById('shortcuts');
window.liveSettings
    .getHelp()
    .then(data => {
        if (!data) throw new Error();
        document.documentElement.dataset.theme = data.theme === 'light' ? 'light' : 'dark';
        for (const { label, keys } of data.shortcuts) {
            const row = document.createElement('li');
            const name = document.createElement('span');
            name.className = 'label';
            name.textContent = label;
            const combo = document.createElement('span');
            combo.className = 'keys';
            for (const key of keys) {
                const kbd = document.createElement('kbd');
                kbd.textContent = key;
                combo.append(kbd);
            }
            row.append(name, combo);
            list.append(row);
        }
    })
    .catch(() => {
        document.getElementById('status').textContent = 'Could not load shortcuts.';
    });
document.getElementById('close').onclick = () => window.liveSettings.close();
document.addEventListener('keydown', event => {
    if (event.key === 'Escape') window.liveSettings.close();
});
