# Class Record: file guide

Upload the **whole folder**, keeping the same structure, wherever you host the app now (Firebase Hosting, GitHub Pages and so on). `index.html` loads everything else.

## Where things are

| Folder / file | What it holds |
|---|---|
| `index.html` | The page itself. Loads the styles and scripts in order. |
| `js/config.js` | **Firebase settings and allowed email domains.** Edit only this file to change them. |
| `js/core/` | Shared helpers, saving and sync (`core.js`), sign-in (`auth.js`), grade computation (`grades.js`) |
| `js/shell.js` | Sidebar, course picker, page header and navigation |
| `js/pages/` | Today, Class record, Course home, Attendance, Results, Settings |
| `js/record/` | Class record features: focus encoding, student cards, grade slips, alerts, Given/Not yet, paste scores |
| `js/reports/` | ILO attainment, insights, rankings, exam analysis, forms, print and export, Excel export, risk report, item analysis, seat plan, compare sections, summary |
| `js/setup/` | Course setup, assessment tasks editor, share/import setups, backup and restore |
| `js/admin/` | Admin pages (faculty and usage, announcements, blocked accounts) and demo mode |
| `js/boot.js` | Starts the app. Must stay the last script. |
| `css/tokens.css` | **Colors and fonts for light and dark mode.** Change a color here and it updates everywhere. |
| `css/shell.css` | Sidebar, top bar and page header |
| `css/responsive.css` | Tablet (icon sidebar) and phone (bottom tab bar) layouts |
| `css/theme.css` | Redesign refinements. Loaded last, so it wins over the older rules. |
| other `css/*.css` | Styles for each area, named after it |

## Notes
- The scripts are plain `<script>` files that share one scope, so their order in `index.html` matters. Add new files just above `js/boot.js`.
- Nothing in the grading, attendance, Firebase or export logic changed. Only the split into files and the new design.
- If Firebase can't load (no internet on first open, or the config is blank), the app opens in demo mode with fictional students, as before.
