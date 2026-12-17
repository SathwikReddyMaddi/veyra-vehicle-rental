# Deploy Veyra

Use fictional records only. The simulator logs development email (including password-reset links) to the service console unless an email provider is configured. Limit dashboard access and never use real identity documents.

## 1. Reserve the frontend origin

1. Sign in to Vercel. Choose **Add New → Project → Import Git Repository**, authorize GitHub, then import **SathwikReddyMaddi/veyra-vehicle-rental**.
2. Select **Vite**, set **Root Directory** to **frontend**, and leave the build command and output as **npm run build** and **dist**.
3. Under **Environment Variables**, add **VITE_API_URL** with temporary value `/api/v1/` for Production and deploy. This first deployment reserves the project domain. The API will connect in step 4.
4. Copy the stable production origin from **Project → Settings → Domains**, including HTTPS, without a path or trailing slash. Avoid the individual deployment or preview domain.

## 2. Prepare storage

Create a Cloudinary product environment. Open **Settings → API Keys**, generate a dedicated key and keep its cloud name, API key and API secret in the Render dashboard only. Public images use Cloudinary image delivery. Staff-only documents use authenticated raw uploads and expiring download links. Test document downloads with fictional files and check Cloudinary delivery restrictions for PDFs.

## 3. Deploy Django and PostgreSQL

1. Open Render **New → Blueprint**. Connect GitHub and select the Veyra repository. Select **main** and **render.yaml** at the repository root.
2. Confirm both resources are free and in the same region. Enter the following prompted variables. Do not put secrets in Git or in Vercel client variables.

| Variable | Value to supply |
| --- | --- |
| FRONTEND_URL | Stable production HTTPS origin copied in step 1 |
| CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET | Dedicated product environment credentials |
| DJANGO_SUPERUSER_EMAIL | Your private staff email |
| DJANGO_SUPERUSER_PASSWORD | Unique, randomly generated administrator password |
| DEMO_PASSWORD | Separate random password for fictional customer and host accounts |

3. Select **Apply** or **Deploy Blueprint**. The service receives DATABASE_URL from the database and a generated SECRET_KEY. DEBUG, PYTHON_VERSION, USE_CLOUDINARY and SEED_DEMO are set by the Blueprint. ALLOWED_HOSTS includes RENDER_EXTERNAL_HOSTNAME automatically. Add custom hostnames as a comma-separated ALLOWED_HOSTS value only when needed.
4. In **Web service → Environment** set **CORS_ALLOWED_ORIGINS** and **CSRF_TRUSTED_ORIGINS** to the exact same origin as **FRONTEND_URL**. Both default to that origin. Save and deploy. Never whitelist arbitrary preview sites. Confirm the build logs show migrations and successful startup.
5. Copy the assigned service HTTPS origin. Open its **/api/health/**, **/api/docs/** and **/admin/** paths. Health should return HTTP 200 and JSON. Admin should redirect to its styled sign-in screen.

The build runs **build.sh** from **backend**. It installs dependencies, collects static assets, migrates and runs **bootstrap**. Seeding is transactional and only runs when users and vehicles are empty. Production skips the local demo admin. The designated administrator is created only when absent. Changing the initial password variables later does not reset existing accounts.

Optional mail variables are EMAIL_BACKEND, EMAIL_HOST, EMAIL_PORT, EMAIL_HOST_USER, EMAIL_HOST_PASSWORD, EMAIL_USE_TLS, EMAIL_USE_SSL and DEFAULT_FROM_EMAIL. Render free services block outbound ports 25, 465 and 587. Use a supported provider port or keep the console backend.

## 4. Connect and verify

1. In **Vercel → Project → Settings → Environment Variables**, replace **VITE_API_URL** with the Render HTTPS origin followed by **/api/v1/** including the final slash. Choose **Deployments → latest production deployment → Redeploy**. Vite embeds this public value at build time.
2. Verify a hard refresh on **/vehicles/12**, remote images, date search, registration, login, reload, logout, demo payment, invoice, cancellation, owner submission and approval. Check that Cloudinary uploads still display after another Render deploy. Test staff document access in a separate staff session.
3. The refresh cookie uses Secure, HttpOnly and SameSite=None. Browsers blocking third-party cookies can still block session restoration. Use same-site custom domains for the app and API if persistent login is required in these browsers.
4. Verify both public links return HTTP 200 and show the expected content before adding them to README and GitHub About. Set the website as the homepage and include the documentation link in the description. Never publish staff credentials.

## Monitoring and limits

On UptimeRobot, select **New monitor → HTTP(s)**, paste the service origin with **/api/health/**, choose a ten-minute interval, add an alert contact and save. Check the first successful response. This is optional and consumes service hours. It cannot renew a database or guarantee availability.

[Render free services](https://render.com/docs/free) sleep after 15 minutes idle and can take about a minute to wake. Each workspace shares 750 free instance hours per month. The filesystem is ephemeral and persistent disks are unavailable. Free PostgreSQL expires after 30 days, has 1 GB storage and no managed backups. Export data or upgrade before expiry. An expired database is inaccessible and deleted after a 14-day upgrade window. [Vercel Hobby](https://vercel.com/docs/plans/hobby) is for personal projects and includes 100 GB of fast data transfer per month.
