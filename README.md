# TIC Report Submission Portal

Static student-facing website (HTML/CSS/JavaScript) for GitHub Pages, with Google Apps Script as the lightweight Drive upload backend.

## Features
- Name + Registration Number + PDF/DOCX/ZIP upload
- Student access: anyone with the webpage link
- Each submission is a separate file
- File name: `StudentName_RegNo_Report.ext`
- Monthly destination folder at Drive root: `TIC Reports | Month YYYY`
- Chunked upload requests (3 MiB chunks), temporary chunks are deleted after successful assembly
- No database and no paid hosting required

## Important file-size note
The UI accepts files up to 50 MiB. Google Apps Script has request, execution-time and memory quotas that can vary; although this implementation sends small chunks, assembling a 50 MiB file in one Apps Script execution may hit a quota on some accounts. Test with a large sample before using it with a full batch. For guaranteed high-volume 50 MB uploads, use a dedicated backend/storage service (not only Apps Script).

## Setup (mam/admin)

1. Open [script.google.com](https://script.google.com/) while signed into the Google account whose Drive should receive reports.
2. Create a new Apps Script project. Copy `apps-script/Code.gs` into the editor and save.
3. Project Settings → Time zone: **Asia/Kolkata**.
4. Deploy → New deployment → Select type **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Deploy and complete Google's authorization prompt. Copy the Web App URL ending in `/exec`.
6. Open the GitHub Pages website, click **Mam / Admin**, paste the URL, click **Save connection**, then **Create / check this month’s folder**.
7. Share the webpage link with students. Students do not need Drive access or a Google login.

The script creates the current month folder directly in mam’s Drive root, named exactly `TIC Reports | Month YYYY`, and saves reports inside it.

## GitHub Pages

1. Create a GitHub repository (e.g. `tic-report-portal`).
2. Upload `index.html`, `style.css`, `app.js` to the repository root. The `apps-script` folder is for the backend source and can also remain in the repo.
3. Repository → Settings → Pages → Deploy from branch → `main` / root.
4. Wait for the published URL and use it as the student link.

## Security / deployment notes
- This is an open public submission form. Anyone with the link can upload; do not use it for confidential, sensitive or personally identifying documents beyond what the course requires.
- Since the Apps Script web app executes as mam, uploaded content is written to mam's Drive. Do not share the Apps Script editor or owner account.
- The backend accepts only PDF/DOCX/ZIP by filename extension. For production, add stronger file-content validation, spam protection, quota controls, and a private admin authentication mechanism.
- The Apps Script URL is saved in browser localStorage. Set it on mam's admin browser and test the connection before sharing the site.
- A Google Apps Script web app can return browser/CORS/redirect errors depending on account/deployment policies. If the admin check or upload fails, verify the deployment is publicly accessible and redeploy after code changes.

## Folder structure
```text
tic-report-submission-portal/
├── index.html
├── style.css
├── app.js
├── README.md
└── apps-script/
    └── Code.gs
```
