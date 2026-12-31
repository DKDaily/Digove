// Opens each job's official link and records in jobs/link-status.json whether the
// job is still listed. Run every day by .github/workflows/check-jobs.yml.
//   node scripts/check_jobs.mjs            check and update jobs/link-status.json
//   node scripts/check_jobs.mjs --dry-run  check and print only
// A job turns inactive only on clear proof that it is gone. When a page can't be
// read (blocked, down, unfamiliar), the job keeps the label it already has.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const JOBS = join(dirname(fileURLToPath(import.meta.url)), '../jobs');
const STATUS_FILE = join(JOBS, 'link-status.json');
const RETRY_MS = 30_000;
const UNCLEAR_DAYS = 3; // after this many days without an answer, the run fails once so GitHub sends an email
const REFRESH_DAYS = 30; // GitHub stops schedules in repos with no commits for 60 days

const ACTIVE = 'active';
const INACTIVE = 'inactive';
const UNCLEAR = 'unclear';

const get = (url) => fetch(url, {
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
    },
    signal: AbortSignal.timeout(30_000),
});

const words = (s) => s.toLowerCase().replace(/&#?\w+;/g, ' ').match(/[\p{L}\p{N}]+/gu) ?? [];
const JOB = '(?:job|position|role|vacancy|requisition|opening|posting)';
const CLOSED_TEXT = new RegExp([
    `\\b(?:this|the) ${JOB}(?: \\w+){0,6} (?:is|has|was)(?: been)? (?:no longer|closed|filled|expired|removed|not available|unavailable)`,
    `\\b${JOB} (?:is )?(?:no longer (?:available|active|open|exists|accepting)|not found|has expired|has been filled)`,
    'no longer accepting applications',
].join('|'), 'i');
const BLOCKED_TEXT = /captcha|access denied|are you a robot|verify (?:that )?you are (?:a )?human|just a moment|unusual traffic|request blocked/i;

/** Decides from a loaded page. Returns [verdict, reason]. */
export function judgePage({ status, startUrl, finalUrl, html, role }) {
    if (status === 404 || status === 410) return [INACTIVE, `page not found (HTTP ${status})`];
    if (status !== 200) return [UNCLEAR, `site answered HTTP ${status}`];

    const visible = html
        .replace(/<(script|style|template|noscript)\b[\s\S]*?<\/\1>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;|\s+/g, ' ');
    const titles = [
        ...[...html.matchAll(/<(title|h1)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => m[2].replace(/<[^>]+>/g, ' ')),
        ...[...html.matchAll(/<meta\b[^>]*og:title[^>]*>/gi)].map((m) => m[0]),
    ].map((t) => new Set(words(t)));
    const showsJob = titles.some((t) => words(role).every((w) => t.has(w)));

    if (!showsJob && BLOCKED_TEXT.test(html)) return [UNCLEAR, 'site blocked the check'];
    const closed = visible.match(CLOSED_TEXT);
    if (closed) return [INACTIVE, `page says "${closed[0]}"`];
    if (showsJob) return [ACTIVE, 'job page is up'];

    // Many sites send a closed job's link to their search page
    const [from, to] = [new URL(startUrl), new URL(finalUrl)];
    const id = from.pathname.split('/').filter((part) => /\d/.test(part)).at(-1);
    if (id && from.host === to.host && !to.href.includes(id)) return [INACTIVE, `link now leads to ${to.origin}${to.pathname}`];
    return [UNCLEAR, 'page opened, but the job title is not on it'];
}

async function check(job) {
    // amazon.jobs sends job links to a page that needs a browser, so ask its own job search instead
    const amazonId = job.officialLink.match(/^https:\/\/(?:www\.)?amazon\.jobs\/(?:[\w-]+\/)?jobs\/(\d+)/)?.[1];
    try {
        if (amazonId) {
            const res = await get(`https://www.amazon.jobs/en/search.json?base_query=${amazonId}&result_limit=10`);
            if (!res.ok) return [UNCLEAR, `Amazon job search answered HTTP ${res.status}`];
            const data = await res.json();
            if (data.error || !Array.isArray(data.jobs)) return [UNCLEAR, 'Amazon job search gave no usable answer'];
            return data.jobs.some((j) => String(j.id_icims) === amazonId)
                ? [ACTIVE, 'listed in Amazon job search']
                : [INACTIVE, 'no longer in Amazon job search'];
        }
        const res = await get(job.officialLink);
        return judgePage({ status: res.status, startUrl: job.officialLink, finalUrl: res.url, html: await res.text(), role: job.role });
    } catch (err) {
        return [UNCLEAR, `could not open the page (${err.cause?.code ?? err.name})`];
    }
}

/** Two checks must agree before a job is called gone. */
async function checkTwice(job) {
    const [verdict, reason] = await check(job);
    if (verdict === ACTIVE) return [verdict, reason];
    await new Promise((resolve) => { setTimeout(resolve, RETRY_MS); });
    const [again, reasonAgain] = await check(job);
    if (again === ACTIVE || again === verdict) return [again, reasonAgain];
    return [UNCLEAR, `${reason}, then ${reasonAgain}`];
}

async function main() {
    const dryRun = process.argv.includes('--dry-run');
    const today = new Date().toISOString().slice(0, 10);
    const daysSince = (date) => (Date.parse(today) - Date.parse(date)) / 86_400_000;
    const jobs = JSON.parse(readFileSync(join(JOBS, 'jobs.json'), 'utf8'));
    const old = existsSync(STATUS_FILE) ? JSON.parse(readFileSync(STATUS_FILE, 'utf8')) : { updated: '', jobs: {} };
    const next = {};
    const lines = [];
    const changes = [];
    let alert = false;

    // Jobs closed by hand are always inactive, so there is nothing to check
    const open = jobs.filter((job) => job.status === 'Open');
    const results = await Promise.all(open.map(checkTwice));
    for (const [i, job] of open.entries()) {
        const [verdict, reason] = results[i];
        // A changed link starts fresh
        const before = old.jobs[job.number]?.link === job.officialLink ? old.jobs[job.number] : { link: job.officialLink, status: ACTIVE };
        const now = { link: job.officialLink, status: verdict === UNCLEAR ? before.status : verdict };
        if (verdict === UNCLEAR) {
            now.unclearSince = before.unclearSince ?? today;
            if (daysSince(now.unclearSince) === UNCLEAR_DAYS) alert = true;
        }
        next[job.number] = now;
        if (now.status !== before.status) changes.push({ job, text: `Job ${job.number} is now ${now.status === ACTIVE ? 'Active' : 'Inactive'}`, reason });
        const label = verdict === UNCLEAR ? `could not tell, stays ${now.status}` : now.status;
        lines.push(`Job ${job.number} (${job.company}): ${label}. ${reason}`);
    }

    console.log(lines.join('\n'));
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.map((l) => `- ${l}`).join('\n')}\n`);
    if (dryRun) return;
    if (JSON.stringify(next) !== JSON.stringify(old.jobs) || !(daysSince(old.updated) < REFRESH_DAYS)) {
        writeFileSync(STATUS_FILE, `${JSON.stringify({ updated: today, jobs: next }, null, 2)}\n`);
    }
    // The workflow turns these into a GitHub issue, so the owner hears about each change
    if (changes.length && process.env.GITHUB_OUTPUT) {
        appendFileSync(process.env.GITHUB_OUTPUT, `title=${changes.map((c) => c.text).join(', ')}\n`);
        writeFileSync(process.env.ISSUE_FILE, `${changes.map(({ job, text, reason: why }) => `- **${text}:** ${job.role}, ${job.company}. Reason: ${why}. [Check the official page](${job.officialLink})`).join('\n')}

The label on digove.com has already changed. If this is wrong, tell Claude in the Digove project. If it's right, close this issue.
`);
    }
    if (alert && process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'alert=true\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
