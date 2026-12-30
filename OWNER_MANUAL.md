# SNEHRA — Owner & Operations Guide

## 1. Separate URLs
- **Public Customer Website:** `https://<your-domain>/`
- **Private Admin Dashboard:** `https://<your-domain>/admin` (strictly blocked from search engines via `robots.txt` and `noindex, nofollow`; no links appear on the public website)

## 2. First-Time Account Setup (RBAC)
1. Navigate directly to `/admin`.
2. Sign in with Google. The very first verified account to sign in automatically becomes **Primary Owner (`SUPER_ADMIN`)** (you can also pin this via the `SUPER_ADMIN_EMAIL` environment variable).
3. Inside **Team, Audit & Backups**, invite:
   - **Company Owner (`COMPANY_OWNER`)** — Can add, edit, publish, approve employee submissions, manage stock, offers, CMS content, and enquiries. Cannot remove the Primary Owner, change security settings, access backups, or permanently delete records.
   - **Employee (`EMPLOYEE`)** — Can add products, upload images, update stock, manage assigned enquiries, and request deletions. All product additions/edits wait for Owner approval while the live published version stays unchanged.

## 3. Routine Business Operations
- **Products & Approvals:** Add pieces under **Products & Stock**. Prices left blank display truthfully as *Price on Enquiry*. Confidential stock counts are never sent to public APIs.
- **Bulk Import:** Under **Media & Bulk Import**, download the `.xlsx` template, fill SKUs and details, upload to preview row-level errors, confirm import, and roll back any batch if needed. Upload ZIP archives of images named by SKU (e.g. `SNR-NCK-001.jpg`) to auto-attach photographs.
- **Reference Metal Rates:** Under **Rates & Pricing**, enter verified daily gold/silver rates with source name and IST publication timestamp. Rates expire automatically after 24 hours and are logged in the audit trail.
- **Website & Legal:** Update English & Marathi headlines, contact details, showroom address/hours, and legal policy drafts without editing code. All legal pages are flagged for lawyer and chartered accountant review under Indian law (DPDP Act 2023, Consumer Protection Act, E-Commerce Rules, GST, and BIS hallmarking).

## 4. Backups & Recovery
- Primary Owners can generate and download JSON database snapshots under **Team, Audit & Backups**.
- For production hosting, enable automated encrypted PostgreSQL backups and point-in-time recovery in Cloud SQL.
- Verify restoration periodically on an isolated staging database before publishing changes.

## 5. Required Pre-Launch Review
Before connecting your live domain:
- Replace placeholder Pune street address, phone, WhatsApp, email, and business hours inside **Website & Legal**.
- Have qualified Indian legal counsel and a Chartered Accountant review and approve all draft legal policies and BIS/GST disclosures.
- Configure verified `APP_URL` and optional `METAL_RATES_API_URL` environment variables (see `.env.example`).
