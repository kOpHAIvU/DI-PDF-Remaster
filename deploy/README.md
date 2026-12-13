# Deploying di_pdf_viewer to S3 + CloudFront

The viewer is built as a static export (`STATIC_EXPORT=true` in `next.config.ts`) and served from a private S3 bucket
through CloudFront. Without `STATIC_EXPORT` the app builds as before, so `npm run dev` and Netlify are unchanged.

```
browser ─► CloudFront ─► viewer-request function (clean URLs) ─► S3 bucket (private, read by CloudFront only)
```

## Pipelines

| Workflow | Runs on | Does |
|---|---|---|
| `.github/workflows/viewer-ci.yml` | Pull requests, pushes to `develop` and `production` that touch the viewer | Lint, typecheck, unit tests, the CloudFront URL mapping tests, the static export build |
| `.github/workflows/viewer-deploy.yml` | Pushes to `production` that touch the viewer, or by hand (Actions > Viewer deploy > Run workflow) | Builds the export, uploads it to S3, publishes the URL mapping function, invalidates CloudFront |

## How `/file/<id>` works without a server

A static export cannot build a page per file id. It builds one page for the id `_` (`STATIC_ROUTE_ID`), and the
CloudFront function `cloudfront/viewer-request.js` serves that page for every id:

| Request | File served |
|---|---|
| `/file/665f…/`, `/file/665f…?shared=…` | `/file/_/index.html` |
| `/files/665f…/` | `/files/_/index.html` |
| `/file/665f…/__next._tree.txt` (client navigation) | `/file/_/__next._tree.txt` |
| `/auth/signin` | `/auth/signin/index.html` |

The page reads the real id from the URL with `useRouteId()`. Share links already sent by email keep working.
Test the mapping with `node --test deploy/cloudfront/viewer-request.test.mjs`.

## One-time AWS setup

Use one region for the bucket (for example `ap-southeast-1`). CloudFront itself is global.

### 1. S3 bucket

1. S3 > Create bucket, for example `di-pdf-viewer-prod`. Keep **Block all public access** on.
2. Nothing else: CloudFront reads it through Origin Access Control, and the bucket is never a public website.

### 2. CloudFront function

1. CloudFront > Functions > Create function. Name `di-pdf-viewer-url-mapping`, runtime `cloudfront-js-2.0`.
2. Paste `cloudfront/viewer-request.js`, Save, then Publish. Later deploys update and publish it themselves.

### 3. CloudFront distribution

1. CloudFront > Create distribution. Origin: the bucket's **REST** endpoint (`<bucket>.s3.<region>.amazonaws.com`),
   not the website endpoint.
2. Origin access: **Origin access control settings**, create a new OAC (sign requests).
3. Default cache behavior:
   - Viewer protocol policy: **Redirect HTTP to HTTPS**
   - Cache policy: **CachingOptimized**. It honours the `Cache-Control` the deploy sets: a year for `_next/static/*`,
     revalidate on every request for pages.
   - Function associations: **Viewer request**, CloudFront Functions, `di-pdf-viewer-url-mapping`.
4. Leave **Default root object** empty: the function maps `/` to `/index.html`.
5. Create. Then copy the bucket policy CloudFront offers, or fill in `aws/viewer-bucket-policy.json`
   (`VIEWER_BUCKET`, `ACCOUNT_ID`, `DISTRIBUTION_ID`), into S3 > bucket > Permissions > Bucket policy.
6. Error pages > Create custom error response, twice: for **403** and for **404**, response page path `/404.html`,
   response code **404**. A missing object in a private bucket answers 403, so both are needed.
7. Optional, your own domain: request a certificate in **ACM in us-east-1**, add the domain as an alternate domain name,
   and point a CNAME at the `*.cloudfront.net` name.

### 4. IAM user for GitHub Actions

1. IAM > Policies > Create policy > JSON: `aws/viewer-deploy-policy.json` with `VIEWER_BUCKET`, `ACCOUNT_ID`,
   `DISTRIBUTION_ID` and `FUNCTION_NAME` filled in. It can only write this bucket, invalidate this distribution and
   publish this function.
2. IAM > Users > Create user `github-viewer-deploy`, no console access, attach the policy.
3. Security credentials > Create access key (third-party service). Store it only in GitHub.

### 5. GitHub settings

Settings > Environments > New environment `production` (optional: restrict it to the `production` branch).
In that environment add:

| Kind | Name | Example |
|---|---|---|
| Secret | `AWS_ACCESS_KEY_ID` | from step 4 |
| Secret | `AWS_SECRET_ACCESS_KEY` | from step 4 |
| Variable | `AWS_REGION` | `ap-southeast-1` |
| Variable | `VIEWER_S3_BUCKET` | `di-pdf-viewer-prod` |
| Variable | `VIEWER_CLOUDFRONT_DISTRIBUTION_ID` | `E1ABCDEF234567` |
| Variable | `VIEWER_CLOUDFRONT_FUNCTION` | `di-pdf-viewer-url-mapping` |
| Variable | `NEXT_PUBLIC_FE_URI` | `https://d111111abcdef8.cloudfront.net` or your domain |
| Variable | `NEXT_PUBLIC_BE_URI` | the backend API base, same shape as in `di_pdf_viewer/.env` |
| Variable | `NEXT_PUBLIC_SOCKET_URI` | the backend Socket.io address |
| Variable | `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Google OAuth client id |
| Variable | `NEXT_PUBLIC_GOOGLE_API_KEY` | Google Picker API key |

`NEXT_PUBLIC_*` values end up in the JavaScript every visitor downloads, so they are variables, not secrets.

### 6. Point the rest at the new address

- Backend `.env`: `FE_URI` = the CloudFront address. CORS (`main.ts`) and links in emails use it.
- Google Cloud Console: add the CloudFront address to the OAuth client's authorised JavaScript origins, and restrict
  the Picker API key to it.

## First deploy

Actions > **Viewer deploy** > Run workflow on `production`. Then open the CloudFront address, sign in, open a file,
and open a folder.

## Cost

Requests and transfer go through CloudFront (always free tier: 1 TB and 10 million requests a month, 2 million
function invocations). S3 only stores a few tens of MB and serves cache misses: well under a cent a month.
Invalidating `/*` counts as one path of the 1,000 free a month.
