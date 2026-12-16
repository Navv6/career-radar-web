# Career Radar

[Open Career Radar](https://navv6.github.io/career-radar-web/)

The public dashboard shows job postings and their current application status without signing in. Its snapshot contains only company, job title, original link, deadline, availability, and the current application status or stage. The catalog and personal data continue to live in the private workspace.

Use the existing authenticated workspace on the same page to edit application status and access private notes, profile, evaluations and detailed application history. The workspace token lives only in the current tab’s memory.

The public feed is read-only. A validated snapshot is published to `public/feeds/jobs.json` independently of private edits. The Pages workflow runs the privacy audit, model tests, build and browser tests before deploying the static export.
