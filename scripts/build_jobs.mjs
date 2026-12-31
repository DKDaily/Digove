// Builds the Jobs section from jobs/jobs.json: the list (/jobs), one page per
// job (/jobs/<slug>) and a link preview image per job. wrangler runs this
// before every deploy (see "build" in wrangler.jsonc). Output is not committed.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = join(ROOT, 'site');
const LOGOS = join(SITE, 'assets/img/logos');
const ORIGIN = 'https://www.digove.com';

const REQUIRED = ['number', 'slug', 'role', 'company', 'city', 'level', 'status', 'officialLink'];
const OPTIONAL = ['logo', 'location', 'workMode', 'experience', 'degree', 'type', 'about', 'requirements', 'goodToHave', 'goodToKnow', 'skills', 'pay', 'lastDate', 'dateAdded', 'youtubeId', 'instagramLink', 'youtubeLink', 'note'];
const LISTS = ['city', 'level', 'skills', 'requirements', 'goodToHave', 'goodToKnow'];
const LINKS = ['officialLink', 'instagramLink', 'youtubeLink'];
const LEVELS = ['Freshers', 'Experienced'];

// ---------- Read and check the data ----------

function loadJobs() {
    let raw;
    try {
        raw = JSON.parse(readFileSync(join(ROOT, 'jobs/jobs.json'), 'utf8'));
    } catch (err) {
        fail([`The file is not valid JSON. Look for a missing or extra comma or quote. ${err.message}`]);
    }
    if (!Array.isArray(raw)) fail(['The file must be a list that starts with [ and ends with ].']);

    const problems = [];
    const seen = { number: new Set(), slug: new Set() };
    const jobs = raw.map((entry, i) => {
        const name = `Job ${entry?.number || `at position ${i + 1}`}`;
        const problem = (text) => problems.push(`${name}: ${text}`);
        if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
            problem('must be an entry in { }.');
            return null;
        }
        const job = {};
        for (const key of Object.keys(entry)) {
            if (!REQUIRED.includes(key) && !OPTIONAL.includes(key)) problem(`unknown field "${key}".`);
        }
        for (const key of [...REQUIRED, ...OPTIONAL]) {
            const list = [entry[key] ?? ''].flat();
            if (list.some((v) => typeof v !== 'string')) {
                problem(`"${key}" must be text in quotes.`);
                return null;
            }
            const values = list.map((v) => v.trim()).filter(Boolean);
            if (values.length > 1 && !LISTS.includes(key)) problem(`"${key}" can hold only one value.`);
            job[key] = LISTS.includes(key) ? values : values[0] ?? '';
            if (REQUIRED.includes(key) && !values.length) problem(`"${key}" is missing.`);
        }
        if (job.number && !/^\d+$/.test(job.number)) problem('"number" must contain only digits, such as "02".');
        if (job.slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(job.slug)) problem('"slug" can use only small letters, numbers and single hyphens.');
        if (job.status && !['Open', 'Closed'].includes(job.status)) problem('"status" must be "Open" or "Closed".');
        if (job.level.some((l) => !LEVELS.includes(l))) problem('"level" must be "Freshers" or "Experienced".');
        if (job.youtubeId && !/^[\w-]{11}$/.test(job.youtubeId)) problem('"youtubeId" must be only the 11-character ID, such as "wBjkwG9Ix2o", not the full link.');
        if (job.logo && !(/^[\w-]+\.(svg|png|webp|jpg)$/.test(job.logo) && existsSync(join(LOGOS, job.logo)))) problem(`"logo" ${job.logo} is not a file in site/assets/img/logos/.`);
        for (const key of LINKS) {
            if (job[key] && !(/^https:\/\//.test(job[key]) && URL.canParse(job[key]))) problem(`"${key}" must be a full link that starts with https://`);
        }
        for (const [key, id] of [['number', Number(job.number)], ['slug', job.slug]]) {
            if (job[key] && seen[key].has(id)) problem(`"${key}" ${job[key]} is already used by another job.`);
            seen[key].add(id);
        }
        return job;
    });
    if (problems.length) fail(problems);
    return jobs.sort((a, b) => Number(b.number) - Number(a.number));
}

function fail(problems) {
    console.error(`\njobs/jobs.json needs a fix. Nothing was published.\n${problems.map((p) => `  - ${p}`).join('\n')}\n`);
    process.exit(1);
}

// ---------- HTML ----------

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const icon = (body) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const ICONS = {
    arrow: icon('<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>'),
    back: icon('<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>'),
    external: icon('<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>'),
    pin: icon('<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>'),
    work: icon('<rect width="20" height="14" x="2" y="7" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>'),
    search: icon('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'),
    grid: icon('<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>'),
    list: icon('<path d="M3 6h18"/><path d="M3 12h18"/><path d="M3 18h18"/>'),
    copy: icon('<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2"/>'),
    play: icon('<circle cx="12" cy="12" r="10"/><path d="m10 8 6 4-6 4z"/>'),
    close: icon('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
    whatsapp: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51l-.57-.01c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.69.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88a9.83 9.83 0 0 1 9.88 9.89c0 5.45-4.44 9.88-9.88 9.88m8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89a11.82 11.82 0 0 0-3.48-8.42"/></svg>',
};

// The footer is copied from the home page, so there is only one to maintain.
const FOOTER = readFileSync(join(SITE, 'index.html'), 'utf8').match(/<footer class="site-footer[\s\S]*?<\/footer>/)?.[0];
if (!FOOTER) throw new Error('No <footer class="site-footer"> found in site/index.html');

// Adds ?v=<content hash>, so a changed CSS or JS file gets a new address and a
// browser can never pair a new page with an old saved copy.
const asset = (path) => `${path}?v=${createHash('sha256').update(readFileSync(join(SITE, path))).digest('hex').slice(0, 10)}`;

// Active unless closed by hand in jobs.json, or the daily check (scripts/check_jobs.mjs)
// found that this official link no longer lists the job.
const STATUS_FILE = join(ROOT, 'jobs/link-status.json');
const linkStatus = existsSync(STATUS_FILE) ? JSON.parse(readFileSync(STATUS_FILE, 'utf8')).jobs : {};
const isActive = (job) => {
    const checked = linkStatus[job.number];
    return job.status === 'Open' && !(checked?.link === job.officialLink && checked.status === 'inactive');
};
// Without a logo file, the card shows the company's first letter
const companyLogo = (job) => (job.logo
    ? `<img class="job-logo" src="/assets/img/logos/${job.logo}" alt="" width="48" height="48">`
    : `<span class="job-logo" aria-hidden="true">${esc([...job.company][0])}</span>`);
const shortExperience = (job) => job.experience.split(/,| \(/)[0].trim();
const fullLocation = (job) => job.location || job.city.join(', ');
// Cards, titles and preview images leave out a list in brackets: "Work from home, India (Hyderabad, ...)"
const shortLocation = (job) => fullLocation(job).split(' (')[0];
const statusBadge = (job) => `<span class="badge ${isActive(job) ? 'badge-live' : 'badge-closed'}">${isActive(job) ? 'Active' : 'Inactive'}</span>`;

function page({ title, description, path, image, imageAlt, main }) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${esc(title)} · Digove</title>
    <meta name="description" content="${esc(description)}">
    <meta name="theme-color" content="#060a13">
    <link rel="canonical" href="${ORIGIN}${path}">
    <meta property="og:site_name" content="Digove">
    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(description)}">
    <meta property="og:type" content="website">
    <meta property="og:url" content="${ORIGIN}${path}">
    <meta property="og:image" content="${ORIGIN}${image}">
    <meta property="og:image:type" content="image/png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${esc(imageAlt)}">
    <meta name="twitter:card" content="summary_large_image">
    <link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500&display=swap">
    <link rel="stylesheet" href="${asset('/assets/css/home.css')}">
    <link rel="stylesheet" href="${asset('/assets/css/jobs.css')}">
</head>
<body>
    <header class="site-header">
        <div class="container">
            <a href="/" class="brand" aria-label="Digove home"><span class="brand-mark">D</span>Digove</a>
            <div class="header-actions">
                <a class="header-link" href="/jobs"${path === '/jobs' ? ' aria-current="page"' : ''}>Jobs</a>
                <a class="btn btn-primary btn-sm" href="/wazuh-4/">Open tools</a>
            </div>
        </div>
    </header>

    <main class="jobs-main">
        <div class="container">
${main}
        </div>
    </main>

    ${FOOTER}
    <script src="${asset('/assets/js/footer.js')}" defer></script>
    <script src="${asset('/assets/js/jobs.js')}" defer></script>
</body>
</html>
`;
}

function jobCard(job) {
    const search = [`job ${job.number}`, job.role, job.company, job.location, ...job.city, job.workMode, job.type, ...job.level, ...job.skills].join(' ').toLowerCase();
    return `                <li data-number="${Number(job.number)}" data-city="${esc(job.city.join('|'))}" data-level="${esc(job.level.join('|'))}" data-search="${esc(search)}">
                    <a class="card job-card${isActive(job) ? '' : ' is-inactive'}" href="/jobs/${job.slug}">
                        <span class="card-top"><span class="job-tag"><span class="job-no">Job ${job.number}</span>${statusBadge(job)}</span>${companyLogo(job)}</span>
                        <h2>${esc(job.role)}</h2>
                        <span class="job-company">${esc(job.company)}</span>
                        <span class="job-meta">
                            <span>${ICONS.pin}${esc(shortLocation(job))}</span>
                            <span>${ICONS.work}${esc(shortExperience(job) || job.level.join(', '))}</span>
                        </span>
                        <span class="card-cta">View job ${ICONS.arrow}</span>
                    </a>
                </li>`;
}

function listPage(jobs) {
    const cities = [...new Set(jobs.flatMap((j) => j.city))].sort((a, b) => a.localeCompare(b));
    const main = `            <div class="jobs-head">
                <h1><span class="grad-text">Jobs</span></h1>
                <p>Find the job from the video. Search by its number, role or company.</p>
            </div>

            <form class="job-filters" id="jobFilters" role="search" hidden>
                <label class="job-search">
                    <span class="sr-only">Search jobs</span>
                    ${ICONS.search}
                    <input type="search" name="q" placeholder="Job number, role or company" autocomplete="off" enterkeyhint="search">
                </label>
                <label class="job-city">
                    <span class="sr-only">City</span>
                    <select name="city">
                        <option value="">All cities</option>
${cities.map((c) => `                        <option>${esc(c)}</option>`).join('\n')}
                    </select>
                </label>
                <fieldset class="job-levels">
                    <legend class="sr-only">Experience</legend>
                    <label><input type="radio" name="level" value="" checked><span>All</span></label>
${LEVELS.map((l) => `                    <label><input type="radio" name="level" value="${l}"><span>${l}</span></label>`).join('\n')}
                </fieldset>
            </form>

            <div class="job-bar">
                <p class="job-count" id="jobCount" role="status">${jobs.length} ${jobs.length === 1 ? 'job' : 'jobs'}</p>
                <fieldset class="job-levels job-view" id="jobView" hidden>
                    <legend class="sr-only">View</legend>
                    <label><input type="radio" name="view" value="grid" checked><span>${ICONS.grid}Grid</span></label>
                    <label><input type="radio" name="view" value="list"><span>${ICONS.list}List</span></label>
                </fieldset>
            </div>
            <ul class="job-list" id="jobList">
${jobs.map(jobCard).join('\n')}
            </ul>
            <div class="job-empty" id="jobEmpty" hidden>
                <p>No jobs match. Try another word or clear the filters.</p>
                <button class="btn btn-ghost" type="button" id="jobClear">Clear filters</button>
            </div>
            <p class="disclaimer">Independent job posts. Not affiliated with the companies. Never pay to apply.</p>`;
    return page({
        title: 'Jobs',
        description: 'Jobs from the Digove videos, each with a link to apply on the official company site. Free, no sign-up.',
        path: '/jobs',
        image: '/assets/img/jobs/all.png',
        imageAlt: 'Digove Jobs',
        main,
    });
}

const bullets = (items) => items.length && `<ul>${items.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>`;

function jobPage(job) {
    const path = `/jobs/${job.slug}`;
    const headline = `${job.role} at ${job.company}, ${shortLocation(job)}`;
    const title = isActive(job) ? headline : `Inactive: ${headline}`;
    const description = isActive(job)
        ? `Job ${job.number}. ${job.experience ? `Experience: ${job.experience}.` : `For: ${job.level.join(', ')}.`} See the details and apply on the official site.`
        : `Job ${job.number} is no longer active. See other jobs on Digove.`;
    const facts = [
        ['Role', job.role],
        ['Company', job.company],
        ['Location', fullLocation(job)],
        ['Work mode', job.workMode],
        ['Experience', job.experience],
        ['Level', job.level.join(', ')],
        ['Education', job.degree],
        ['Type', job.type],
        ['Pay', job.pay],
        ['Last date', job.lastDate],
        ['Date added', job.dateAdded],
    ].filter(([, value]) => value);
    const videos = [['Instagram', job.instagramLink], ['YouTube', job.youtubeLink]].filter(([, link]) => link);
    const sections = [
        ['About the role', job.about && `<p>${esc(job.about)}</p>`],
        ['What you need', bullets(job.requirements)],
        ['Good to have', bullets(job.goodToHave)],
        ['Good to know', bullets(job.goodToKnow)],
    ].filter(([, body]) => body);
    const share = `https://wa.me/?text=${encodeURIComponent(`${title}\n${ORIGIN}${path}`)}`;

    const main = `            <article class="job">
                <div class="job-top">
                    <a class="back-link" href="/jobs">${ICONS.back}All jobs</a>
                    <span class="job-tag"><span class="job-no">Job ${job.number}</span>${statusBadge(job)}</span>
                </div>
                <h1>${esc(job.role)}</h1>
                <p class="job-sub">${esc(job.company)} · ${esc(shortLocation(job))}</p>

                <div class="job-actions${job.youtubeId ? '' : ' no-video'}">
${isActive(job)
        ? `                    <a class="btn btn-primary btn-apply" href="${esc(job.officialLink)}" target="_blank" rel="noopener noreferrer">Apply on the official site ${ICONS.external}</a>`
        : '                    <p class="closed-note">This job is no longer active</p>'}
${job.youtubeId ? `                    <a class="btn btn-ghost btn-video" href="https://www.youtube.com/shorts/${job.youtubeId}" target="_blank" rel="noopener noreferrer" data-video="${job.youtubeId}">${ICONS.play}Play to watch the full job description</a>
` : ''}                    <a class="btn btn-ghost" href="${esc(share)}" target="_blank" rel="noopener noreferrer">${ICONS.whatsapp}Share on WhatsApp</a>
                    <button class="btn btn-ghost" type="button" data-copy="${ORIGIN}${path}">${ICONS.copy}<span aria-live="polite">Copy link</span></button>
                </div>

                <dl class="job-facts">
${facts.map(([label, value]) => `                    <div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('\n')}
${job.skills.length ? `                    <div><dt>Key skills</dt><dd><ul class="chips">${job.skills.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></dd></div>` : ''}
                </dl>
${sections.map(([heading, body]) => `                <section class="job-section"><h2>${heading}</h2>${body}</section>`).join('\n')}
${videos.length ? `                <div class="job-actions">
${videos.map(([name, link]) => `                    <a class="btn btn-ghost" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${ICONS.play}${name} video</a>`).join('\n')}
                </div>` : ''}
                <p class="disclaimer">${esc(job.note || `Independent job post. Not affiliated with ${job.company}. Never pay to apply.`)}</p>
            </article>
${job.youtubeId ? `            <dialog class="video-dialog" id="videoDialog" aria-label="Job description video">
                <button class="video-close" type="button" aria-label="Close video">${ICONS.close}</button>
                <div class="video-frame"></div>
            </dialog>` : ''}`;
    return page({ title, description, path, image: `/assets/img/jobs/${job.slug}.png`, imageAlt: `Digove job ${job.number}: ${headline}`, main });
}

// ---------- Link preview images (1200 x 630) ----------

const FONT = {
    fontFiles: ['Inter-Medium.ttf', 'Inter-ExtraBold.ttf'].map((f) => join(ROOT, 'scripts/fonts', f)),
    loadSystemFonts: false,
    defaultFontFamily: 'Inter',
};
const text = (s, x, y, size, fill, weight = 500, extra = '') => `<text x="${x}" y="${y}" font-family="Inter" font-size="${size}" font-weight="${weight}" fill="${fill}" ${extra}>${esc(s)}</text>`;

function textWidth(s, size, weight) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="200">${text(s, 0, 120, size, '#fff', weight)}</svg>`;
    return new Resvg(svg, { font: FONT }).getBBox()?.width ?? 0;
}

function wrap(s, size, weight, maxWidth, maxLines) {
    const lines = [''];
    for (const word of s.split(/\s+/)) {
        const next = `${lines.at(-1)} ${word}`.trim();
        if (lines.at(-1) && textWidth(next, size, weight) > maxWidth) lines.push(word);
        else lines[lines.length - 1] = next;
    }
    if (lines.length <= maxLines) return lines;
    const kept = lines.slice(0, maxLines);
    let last = kept.pop();
    while (last.includes(' ') && textWidth(`${last}…`, size, weight) > maxWidth) last = last.slice(0, last.lastIndexOf(' '));
    return [...kept, `${last}…`];
}

function previewImage({ tag, title, subtitle, note }) {
    // Long titles get a smaller size so three lines still clear the web address
    let size = 76;
    let lines = wrap(title, size, 800, 1040, 3);
    if (lines.length > 2) {
        size = 60;
        lines = wrap(title, size, 800, 1040, 3);
    }
    const lineHeight = Math.round(size * 1.16);
    const top = 248;
    const afterTitle = top + (lines.length - 1) * lineHeight;
    const tagWidth = textWidth(tag, 34, 800) + 56;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
        <defs>
            <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#60a5fa"/><stop offset=".45" stop-color="#3b82f6"/><stop offset="1" stop-color="#22d3ee"/></linearGradient>
            <radialGradient id="a" cx="10%" cy="0%" r="70%"><stop offset="0" stop-color="#3b82f6" stop-opacity=".38"/><stop offset="1" stop-color="#3b82f6" stop-opacity="0"/></radialGradient>
            <radialGradient id="b" cx="100%" cy="100%" r="60%"><stop offset="0" stop-color="#22d3ee" stop-opacity=".22"/><stop offset="1" stop-color="#22d3ee" stop-opacity="0"/></radialGradient>
        </defs>
        <rect width="1200" height="630" fill="#060a13"/><rect width="1200" height="630" fill="url(#a)"/><rect width="1200" height="630" fill="url(#b)"/>
        <rect x="80" y="64" width="64" height="64" rx="18" fill="url(#g)"/>${text('D', 112, 111, 40, '#04101f', 800, 'text-anchor="middle"')}
        ${text('Digove', 164, 110, 40, '#e6edf7', 800)}
        <rect x="${1120 - tagWidth}" y="66" width="${tagWidth}" height="60" rx="30" fill="#3b82f6" fill-opacity=".18" stroke="#60a5fa" stroke-opacity=".6" stroke-width="2"/>
        ${text(tag, 1120 - tagWidth / 2, 108, 34, '#7cb3ff', 800, 'text-anchor="middle"')}
        ${lines.map((l, i) => text(l, 80, top + i * lineHeight, size, '#ffffff', 800)).join('')}
        ${text(wrap(subtitle, 42, 500, 1040, 1)[0], 80, afterTitle + 76, 42, '#7cb3ff')}
        ${note ? text(wrap(note, 34, 500, 1040, 1)[0], 80, afterTitle + 134, 34, '#a9b6cc') : ''}
        <rect x="0" y="618" width="1200" height="12" fill="url(#g)"/>
        ${text('www.digove.com/jobs', 80, 580, 30, '#8f9db5')}
    </svg>`;
    return new Resvg(svg, { font: FONT }).render().asPng();
}

// ---------- Write everything ----------

const jobs = loadJobs();
const PAGES = join(SITE, 'jobs');
const IMAGES = join(SITE, 'assets/img/jobs');
for (const dir of [PAGES, IMAGES]) {
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
}
writeFileSync(join(SITE, 'jobs.html'), listPage(jobs));
writeFileSync(join(IMAGES, 'all.png'), previewImage({ tag: 'Jobs', title: 'Find the job from the video', subtitle: 'Apply on the official company site' }));
for (const job of jobs) {
    writeFileSync(join(PAGES, `${job.slug}.html`), jobPage(job));
    writeFileSync(join(IMAGES, `${job.slug}.png`), previewImage({
        tag: isActive(job) ? `Job ${job.number}` : `Job ${job.number} · Inactive`,
        title: job.role,
        subtitle: `${job.company} · ${shortLocation(job)}`,
        note: shortExperience(job) || job.level.join(', '),
    }));
}
console.log(`Built the Jobs section: ${jobs.length} ${jobs.length === 1 ? 'job' : 'jobs'}.`);
