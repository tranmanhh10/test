# A Smiling Leash

Bilingual private Sites preview. The Cloudflare Worker renders the HTML, localized status pages, and a small set of self-hosted assets. Development requires Node.js and uses no packages.

- `npm run build` generates the Worker artifact from `src/` and `assets/`.
- `npm test` runs the route and submission contracts against the built Worker.
- `npm run dev` serves the build locally. The local-only route `/_local-layout-checks/` checks all routes at the required viewport widths with landscape and text scaling samples.
- `qa/acceptance.md` records original Blueprint coverage and release dependencies. `qa/warm-science-mockup-review.md` records the later mockup comparison and regression checks.

## Inquiry receiving contract

The private preview keeps online sending disabled and shows the business email and telephone. Before enabling delivery, obtain business approval for the receiving system, data handling notice and access controls. Update the privacy page for the actual approved process. Configure `INQUIRY_ENABLED=true`, an approved HTTPS `INQUIRY_WEBHOOK_URL`, `INQUIRY_WEBHOOK_TOKEN` and a random `INQUIRY_RECEIPT_SECRET` through server configuration only.

The receiver must persist the inquiry in the approved workflow, honour the `Idempotency-Key` header across retries and return an HTTP 2xx JSON response with `{"accepted": true}` only after receipt. Configure rate limiting and abuse controls for the live route before enabling it. The preview test exercises this contract against a mock receiver. It never contacts the business.

All preview routes send noindex, and the preview XML sitemap has no eligible entries. Before a public domain migration, update crawl policy and sitemap for the approved pages, keep utility pages excluded, and retest the old domain's redirects and canonical host.

## Images in the hosted CMS

In **Website content**, open a page or item and use **Upload image** in its image field. Choose JPEG, PNG or WebP up to 12 MiB and 24 megapixels. The browser prepares a main image (up to 1920 pixels per side) and a preview (up to 480 pixels per side). It uses WebP when available and JPEG otherwise. The JPEG fallback fills transparency with white. The feature shows the selected preview before **Save draft** and requires a separate **Publish draft** to change the website.

Administrators can upload and delete. Editors can select an existing image and save drafts. **Media Library** shows thumbnails, filenames and where each image is used. **Restore previous image** selects the most recent published image for the field. Save and publish the draft to apply it.

The existing Sites bindings `DB` and `BUCKET` store records and objects respectively. The Worker serves image bytes from R2 through its own routes. Unpublished images require a CMS account, and the website image URL serves only images used in visible published content. The library has a limit of 500 images and 512 MiB including previews. Drafts, published content, the previous image and the 40 most recent releases protect referenced files from deletion. An older release can be restored if its images still exist. A failed upload or deletion can leave a cleanup entry in Media Library. Administrators can retry cleanup when the entry allows it.

Apply `0002_images.sql` through the normal Sites deployment workflow. It adds image metadata, reference checks and a usage view. Existing CMS and membership rows are retained. A previous Sites version can still render bundled images because the CMS keeps the bundled selection alongside the uploaded-image reference. Rolling back the deployed version does not remove records or images. Re-deploying the hosted-image version makes those uploads available again. Keep the existing Site audience and its bound resources when deploying or rolling back.

## Standalone account administration

Use Node.js 24.12 or newer in the Node 24 line. In the extracted directory containing `package.json`, run these commands with npm (`npm.cmd` on Windows PowerShell).

```text
npm run build
npm run admin -- setup
npm start
```

The initial setup command asks for the administrator email and an initial password of at least 15 characters, followed by confirmation. The email is visible as you type. Password input stays hidden for both entries. The command prints the generated User ID and refuses setup if an administrator already exists. Email is a username and requires no inbox or email service. Use the setup command once. On later starts, run `npm start`.

Open [the Local sign-in page](http://127.0.0.1:3100/admin/login/). Enter your email or User ID and password, answer the image question, and select **Sign in**. The question asks you to identify one animal or select every matching image. Select **New image question** to replace the current question. Administrators and Editors change their initial password on their first sign-in and then enter the dashboard. **Account settings** shows your email and User ID and lets you change your email and password while signed in.

The server draws the images and checks answers. No internet connection or third-party service is required. Image questions verify interaction. Account recovery requires proof of ownership, so anonymous username lookup and password reset from the old image sequence are disabled.

Local binds to IPv4 loopback, with port 3100 by default. Set `ASL_PORT` to change it. The database defaults to `account-data/cms.sqlite`. If you set `ASL_DATABASE`, use the same path for account setup and server startup.

### Standalone Production

Build with `npm run build`, set `ASL_DATABASE` to your persistent database path, and run `npm run admin -- setup` once if the database has no administrator. Set `NODE_ENV=production`, `ASL_ORIGIN` to the canonical HTTPS origin (including the port if it differs from 443), and `ASL_TLS_CERT` and `ASL_TLS_KEY` to the PEM certificate chain and private key paths. Run `npm start`. The server terminates TLS directly. Set `ASL_BIND` to the listening interface for your deployment. The default is `127.0.0.1`. Use that HTTPS origin for the public site and `/admin/login/`.

Before upgrading, stop the server and back up the database, any WAL/SHM files, and the adjacent media folder. Keep the old `.image-key` with the backup if present and needed for rollback. The migration removes stored image verifiers and invalidates old reset and reveal sessions. Accounts, passwords, roles, website content and media are retained. To roll back, restore the matching source and backup together. The Standalone server runs as one instance, with short-lived visual challenges kept in its memory.
