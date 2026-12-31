# Updating the Jobs section

All jobs live in one file: [`jobs.json`](jobs.json). You never need to touch the page code.
You can edit it on GitHub: open the file, click the pencil icon, make the change, then **Commit changes** to `main`. The site updates by itself in a minute or two.

## Add a job

1. Open `jobs.json` and paste this right after the first `[`, above the other jobs.
2. Fill it in, and keep the comma after the last `}`.
3. Commit the change.

```json
  {
    "number": "03",
    "slug": "03-company-role-city",
    "role": "",
    "company": "",
    "logo": "",
    "city": "",
    "location": "",
    "workMode": "",
    "experience": "",
    "level": "Freshers",
    "degree": "",
    "type": "",
    "about": "",
    "requirements": [],
    "goodToHave": [],
    "goodToKnow": [],
    "skills": ["Skill one", "Skill two"],
    "pay": "",
    "lastDate": "",
    "dateAdded": "",
    "status": "Open",
    "officialLink": "https://",
    "youtubeId": "",
    "instagramLink": "",
    "youtubeLink": "",
    "note": ""
  },
```

- **Leave a field as `""` when the posting doesn't state it.** The page hides it. For no skills, use `[]`.
- **Required:** `number`, `slug`, `role`, `company`, `city`, `level`, `status`, `officialLink`.
- **`slug`** is the page address: `/jobs/03-company-role-city`. Use only small letters, numbers and hyphens. Don't change it after you share the link.
- **`level`** is `"Freshers"` or `"Experienced"`. If a job suits both, use `["Freshers", "Experienced"]`.
- **`logo`** is the file name of the company logo, such as `"amazon.svg"`. First upload a square SVG or PNG to [`site/assets/img/logos/`](../site/assets/img/logos). If you leave it as `""`, the card shows the company's first letter.
- **`city`** feeds the city filter. It can also be a list: `["Hyderabad", "Pune"]`.
- **`location`** is only needed when the page should say more than the city, such as `"Work from home, India (Hyderabad, Pune)"`. The job card leaves out the part in brackets.
- **`about`** is a short text. **`requirements`** ("What you need"), **`goodToHave`** and **`goodToKnow`** are lists, one item per bullet: `["Fluent English", "Own laptop"]`.
- **`experience`:** the job card shows the part before the first comma or bracket; the job page shows all of it.
- **`lastDate`** and **`dateAdded`** are shown exactly as you type them, such as `"15 January 2027"`.
- **`note`** replaces the standard "Independent job post" line at the bottom of the job page. Leave it as `""` to keep the standard line.
- Jobs are listed by number, highest first.

## Add the videos later

- **`youtubeId`** adds the "Play to watch the full job description" button near the top. It plays the video in a pop-up on the page. Put in only the ID: for `https://www.youtube.com/shorts/wBjkwG9Ix2o`, that is `wBjkwG9Ix2o`. The pop-up is vertical, so use Shorts.
- **`instagramLink`** and **`youtubeLink`** are full links. They add buttons lower on the page that open Instagram or YouTube. With a `youtubeId`, you can leave `youtubeLink` empty.

## Active and Inactive

Every morning (about 6:53 AM India time) a GitHub Action opens each job's `officialLink`:

- The job is still listed: it shows **Active**.
- The page is gone, says the job is closed, or now leads somewhere else: it shows **Inactive**. The page stays, says "This job is no longer active", and loses the apply button.
- The page can't be read (blocked or down): nothing changes. After 3 days of this, GitHub emails you to check it by hand.

If a job comes back, it turns Active again by itself. After every change you get a GitHub issue with the reason and the official link, so you can check it. The results are in `link-status.json`; don't edit that file.
To check right now: on GitHub, open **Actions**, then **Check jobs are still active**, then **Run workflow**.

To close a job yourself, change `"status": "Open"` to `"status": "Closed"` and commit. It then always shows Inactive. Don't delete the job.

## If you make a mistake

A missing comma, a wrong field name or a missing required field stops the update, and the live site stays as it was. The build log in Cloudflare and the red cross next to the commit on GitHub say what to fix.

WhatsApp and LinkedIn remember a link's preview for a while, so a change to a job may not show in old previews.
