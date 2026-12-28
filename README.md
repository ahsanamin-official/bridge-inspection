# Sheikhupura bridge inspections

Dashboard with Firebase sign-in, published from `frontend/` by the existing GitHub Pages workflow.
It reuses the previous Firebase project, repository variables, accounts and `firestore.rules`.

## Use
1. Sign in with an ADMIN account.
2. "Update data" > choose Bridge_Dashboard_Map.xlsx. It is saved for everyone.
3. "Users" adds viewers or gives an existing account access.

Only ADMIN accounts can update data or manage users.

Do not commit the workbook or any exported data to this repository: files here are not protected by sign-in.

## Editing
ADMIN and INSPECTOR ("Editor") accounts get "Edit data". Every save appears in "Edit log".
Edits are stored on top of the workbook. If a newer workbook changes a cell, the workbook value wins.
Given values and forecasts come from the workbook only.
"Download Excel" gives the workbook as uploaded, without in-app edits.
The log is not tamper-proof against someone who writes to Firebase directly with an editor account.
