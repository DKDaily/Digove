// Jobs section: search and filters on /jobs; Copy link and the video pop-up on job pages.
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
        // Grid or list: remembered on this device only
        const views = document.getElementById('jobView');
        const list = document.getElementById('jobList');
        const showView = () => list.classList.toggle('is-list', views.querySelector('[value="list"]').checked);
        try {
            const saved = localStorage.getItem('jobView');
            if (saved === 'list' || saved === 'grid') views.querySelector(`[value="${saved}"]`).checked = true;
        } catch { /* storage can be blocked; the grid still works */ }
        views.addEventListener('change', (e) => {
            showView();
            try { localStorage.setItem('jobView', e.target.value); } catch { /* same */ }
        });
        views.hidden = false;
        showView();

        apply(); // the browser may restore earlier choices on Back
        window.addEventListener('pageshow', () => { apply(); showView(); });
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

    // The YouTube player is added on click and removed on close, so the page loads
    // nothing from YouTube until then and the video always stops. Browsers without
    // <dialog> follow the link to YouTube instead.
    const videoButton = document.querySelector('[data-video]');
    const dialog = document.getElementById('videoDialog');
    if (videoButton && dialog?.showModal) {
        const frame = dialog.querySelector('.video-frame');
        videoButton.setAttribute('role', 'button');
        videoButton.addEventListener('keydown', (e) => {
            if (e.key !== ' ') return;
            e.preventDefault();
            videoButton.click();
        });
        videoButton.addEventListener('click', (e) => {
            e.preventDefault();
            const player = document.createElement('iframe');
            player.src = `https://www.youtube.com/embed/${videoButton.dataset.video}?autoplay=1&playsinline=1&rel=0`;
            player.title = 'Job description video';
            player.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
            player.referrerPolicy = 'strict-origin-when-cross-origin'; // YouTube refuses to play without a referrer
            frame.replaceChildren(player);
            dialog.showModal();
        });
        dialog.querySelector('.video-close').addEventListener('click', () => dialog.close());
        dialog.addEventListener('click', (e) => {
            if (e.target === dialog) dialog.close(); // outside the video
        });
        dialog.addEventListener('close', () => frame.replaceChildren()); // also runs on Esc
        // A mouse click on the video moves focus into YouTube, which then gets the Esc key.
        // Take focus back so Esc still closes the pop-up. Keyboard users who tab in are left alone.
        window.addEventListener('blur', () => setTimeout(() => {
            if (dialog.open && document.activeElement?.tagName === 'IFRAME' && frame.matches(':hover') && matchMedia('(hover: hover)').matches) {
                dialog.querySelector('.video-close').focus({ focusVisible: false });
            }
        }));
    }
})();
