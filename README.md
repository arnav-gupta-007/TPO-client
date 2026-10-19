# PIMR Placement Cell Portal

A dark administrative workspace for placement-cell operations. The repository starts with an Express REST API, a Vite/React client, a Supabase migration, and a dashboard/student-record workflow. No production or sample metrics are bundled into the app; dashboard values are calculated by the API from database records.

## What was visible in the staging reference

The unauthenticated staging page showed the Prestige Institute of Management and Research, Gwalior placement portal, with a registered-mobile login and public summary values of 60 students, 32 placed, 53% placement, and 45 offers. The staff portal required a registered mobile login, which was not available for inspection. The local project directory was empty, so there were no existing code features to preserve.

## Architecture

`React + Redux Toolkit Query → Express REST API (/api/v1) → Supabase Auth/PostgreSQL`

The browser stores only the Supabase access token and sends it as a bearer token to Express. Express validates it with Supabase Auth, loads the staff profile, checks server-side permissions, and accesses tables from server-only configuration. The service key is never bundled into Vite. RLS is enabled without browser table policies; app data access is intended to go through the API.

## Implemented in this starter

- Responsive dark navigation and dashboard shell.
- Dashboard KPI cards, UG/PG package summaries, organization package ranking, school placement rates, status breakdowns, UG/PG comparison, filtered student preview, and upcoming drives from live API responses.
- Dashboard filtering, current-filter Excel/CSV exports, Excel template and import preview, server-validated bulk import, and reversible bulk archive for selected students.
- Admin-only Bulk uploads page with downloadable CSV templates and preview/import support for students, organizations, drive attendance, and recruitment round results. Attendance/results templates use IDs shown alongside the importer; organization multi-value fields use semicolons.
- Student list with server-backed search and pagination parameters, plus create-student form and backend validation/duplicate detection.
- Student create/edit form with auto-assigned serial number, student, personal, academic, internship and resume fields, debarment details, and multiple linked offers saved transactionally.
- Organization create/edit form with auto-assigned serial, required purpose, placement status/package details, course/batch/specialization eligibility, and scholar-number lists with automatic PG/UG tally.
- Organization placement and participation workspace with PG/UG registration/attendance/selection/joining summaries, batch filters, drive attendance management/import/export, and paginated student participation views.
- Admin-only Team & permissions directory with staff contact/status search and granular per-module permission editing. Access changes are stored on profiles and checked by the API on subsequent requests.
- Read endpoints for organizations, offers, and campus drives.
- Recruitment process management with organization assignment, process status, ordered interview rounds, candidate search, and per-round candidate outcomes.
- Analytics reports with batch, school, UG/PG, and offer-date filters; monthly offer activity, course outcomes, organization activity, package rankings, and CSV export.
- Supabase schema migration with UUID relations, constraints, indexes, archival fields, recruitment stages/progress, registrations, and audit log table.
- Supabase phone OTP and email/password sign-in, token verification, active-profile checks, permission-aware navigation and API middleware, request limiting, request IDs, and centralized errors.

Team administration still needs implementation before this can be considered production-ready. Dashboard package groups require course `level` (`UG` or `PG`) and `school` fields to be populated. Organization package ranking reads `highest_package_lpa`; student highest and average CTC use each student's maximum offer CTC, including offers marked not joined.

Dashboard rules: `Placed (any offer)` counts distinct filtered students with at least one offer row; total offers counts offer rows. Package averages first keep each student's highest non-null CTC, then average those student values, with UG/PG groups from the course level. Status breakdown prefers explicit student lifecycle status, then offer joining status. School and UG/PG placement counts use unique students with offers. The organization package ranking uses organization `highest_package_lpa`, kept separate from student offer CTC.

## Local setup

1. Install Node.js 20.19+ (Vite 7 requirement) and run `npm install`.
2. Create a Supabase project and apply `server/migrations/001_initial_schema.sql`, `server/migrations/002_dashboard_metrics.sql`, `server/migrations/003_student_details_and_form_offers.sql`, `server/migrations/004_organization_placement_details.sql`, and `server/migrations/005_campus_participation.sql` in order using the Supabase SQL editor or CLI. Populate course school/level values. Provision staff identities through Supabase Auth and add matching `profiles` rows; grant permissions using the `permissions` array (for example `students:write`).
3. Enable phone OTP in Supabase Auth. Copy `server/.env.example` to `server/.env`, then set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CLIENT_ORIGIN`, `PORT`, and `NODE_ENV`. The service key must remain in the server environment only.
4. Copy `.env.example` to `.env` if using a separate API origin. In local development, Vite proxies `/api` to `localhost:4000`.
5. Provision staff identities in Supabase Auth with a phone number for SMS OTP or an email/password for password sign-in. Run `npm run dev` and open the Vite URL. Grant `students:read`, `students:write`, `organizations:read`, `organizations:write`, `analytics:read`, `recruitment:read`, and `recruitment:write` as needed in the profile's permissions array. Admin role bypasses per-module permission checks.

`GET /api/v1/health` is public. All business endpoints require a valid bearer token and an active profile. No database operation has been verified in this workspace because no Supabase project credentials were available.

Bulk CSV imports are available to the admin role at `/bulk-uploads`. Student rows require `full_name`, `scholar_number`, and `batch`; organization rows require `name` and `purpose`; attendance requires `drive_id`, `scholar_number`, and `attendance_status`; recruitment result rows require `round_id`, `scholar_number`, and `status`. Each upload accepts at most 500 rows. Organization imports report row failures while retaining successful rows; student, attendance, and results imports are submitted as one database batch.
