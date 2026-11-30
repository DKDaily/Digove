// Footer "For <word>" rotator for pages outside the Wazuh 4.x hub (the hub has the same logic in its main.js).
document.addEventListener('DOMContentLoaded', () => {
    const el = document.getElementById('rotatingText');
    const link = document.getElementById('linkedinLink');
    if (!el) return;
    const words = el.children;
    let cur = 0, prev = words.length - 1;
    words[0].classList.add('active');
    setInterval(() => {
        words[prev].classList.remove('previous');
        words[cur].classList.remove('active');
        words[cur].classList.add('previous');
        prev = cur;
        cur = (cur + 1) % words.length;
        words[cur].classList.add('active');
        if (link) {
            link.classList.add('linkedin-glow');
            setTimeout(() => link.classList.remove('linkedin-glow'), 1000);
        }
    }, 2500);
});
