// Jobs section: search and filters on /jobs, and Copy link on job pages.
// Nothing typed here leaves the browser.
(() => {
    const form = document.getElementById('jobFilters');
    if (form) {
        const items = [...document.querySelectorAll('#jobList > li')];
        const count = document.getElementById('jobCount');
        const empty = document.getElementById('jobEmpty');

        const apply = () => {
            const city = form.elements.city.value;
            const level = form.elements.level.value;
            const words = form.elements.q.value.toLowerCase().split(/[\s,#]+/).filter(Boolean);
            let shown = 0;
            for (const item of items) {
                const { number, search } = item.dataset;
                // A number on its own means the job number, so "1", "01" and "#01" all find job 01.
                const match = (!city || item.dataset.city.split('|').includes(city))
                    && (!level || item.dataset.level.split('|').includes(level))
                    && words.every((w) => (/^\d+$/.test(w) ? Number(w) === Number(number) : search.includes(w)));
                item.hidden = !match;
                if (match) shown++;
            }
            count.textContent = `${shown} ${shown === 1 ? 'job' : 'jobs'}`;
            empty.hidden = shown > 0;
        };

        form.hidden = false;
        form.addEventListener('input', apply);
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            form.elements.q.blur(); // closes the phone keyboard
        });
        document.getElementById('jobClear').addEventListener('click', () => {
            form.reset();
            apply();
        });
        apply(); // the browser may restore earlier choices on Back
        window.addEventListener('pageshow', apply);
    }

    const copyButton = document.querySelector('[data-copy]');
    if (copyButton) {
        const label = copyButton.querySelector('span');
        let timer;
        copyButton.addEventListener('click', async () => {
            let copied = true;
            try {
                await navigator.clipboard.writeText(copyButton.dataset.copy);
            } catch {
                // In-app browsers (Instagram, YouTube) can block the clipboard API
                const box = document.createElement('textarea');
                box.value = copyButton.dataset.copy;
                box.readOnly = true;
                box.style.cssText = 'position:fixed;top:0;opacity:0';
                document.body.append(box);
                box.select();
                copied = document.execCommand('copy');
                box.remove();
            }
            label.textContent = copied ? 'Link copied' : 'Could not copy';
            clearTimeout(timer);
            timer = setTimeout(() => { label.textContent = 'Copy link'; }, 2000);
        });
    }
})();
