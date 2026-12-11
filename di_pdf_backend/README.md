# 🌐 Backend - DI-PDF Application

This is the backend for **DI-PDF (Document Interface)**, built with **NestJS**.

---

## ⚙️ Getting Started

### 1️⃣ Install Dependencies

```bash
npm install
# or
yarn install
```

### 2️⃣ Start Development Server

```bash
npm run dev
# or
yarn run dev
```

By default, the app will be available at:
👉 http://localhost:8081

### 📦 Environment Variables

This project uses environment variables stored in a .env file.

A template is provided:
📄 [`./.env.example`](./.env.example)
Then update the values accordingly.

### 🧾 Environment Variables Description

| Variable Name                                                               | Description                                                                                                                                                                                              |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`                                                               | MongoDB connection string. See [MongoDB Atlas Guide](https://www.mongodb.com/docs/atlas/tutorial/connect-to-your-cluster/)                                                                               |
| `FE_URI`                                                                    | URI of the frontend app. Check your frontend’s `.env.example`                                                                                                                                            |
| `PORT`                                                                      | Server port (default: `8081`)                                                                                                                                                                            |
| `RABBITMQ_URL` | RabbitMQ URL for the email and `search_index` queues (default `amqp://localhost:5672`) |
| `SEARCH_ENABLED` | `true` turns on PDF text indexing and Elasticsearch search. Off: `/search` matches file names in MongoDB and answers `degraded: true` |
| `ELASTICSEARCH_NODE`, `ELASTICSEARCH_API_KEY` | Elasticsearch URL (e.g. `http://localhost:9200`) and an optional API key |
| `ELASTICSEARCH_INDEX` | Index alias (default `di_pdf_files`) |
| `JWT_SECRET`                                                                | Secret key for signing JWT tokens                                                                                                                                                                        |
| `JWT_ACCESS_TOKEN_EXPIRED`                                                  | JWT access token expiry time, e.g., `30m`                                                                                                                                                                |
| `MAIL_USER`, `MAIL_PASSWORD`                                                | Gmail account and app password. See [Google Support](https://support.google.com/accounts/answer/185833?hl=vi) and [Google Security](https://myaccount.google.com/security)                               |
| `GOOGLE_CLIENT_ID`, `GOOGLE_SECRET`, `GOOGLE_CALLBACK_URL`                  | Google OAuth2 credentials. Follow [Google OAuth Guide](https://developers.google.com/identity/protocols/oauth2/web-server) and create credentials at [Google Console](https://console.cloud.google.com/) |
| `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_S3_BUCKET` | AWS S3 configuration. Go to [AWS S3 Console](https://console.aws.amazon.com/s3) to set up your bucket                                                                                                    |

### 🔌 Services

Redis is hard-coded to `localhost:6379`; RabbitMQ and Elasticsearch come from `.env` (start all three with `npm run infra:up` from the repo root).

| Service | Address | Used for |
| --- | --- | --- |
| Redis | `localhost:6379` | Presigned S3 download URL cache, Nest microservice transport |
| RabbitMQ | `RABBITMQ_URL`, durable queues `email_jobs` (+ `email_jobs.dead`) and `search_index` | Emails, sent through `EmailQueue` and `mail/email.consumer.ts` with retries and a dead-letter queue; search indexing jobs (`module/search/search-index.consumer.ts`). The old non-durable `send_email` queue is no longer used and can be deleted |
| Elasticsearch | `ELASTICSEARCH_NODE`, alias `ELASTICSEARCH_INDEX` | Full-text search over names, PDF text and notes (`module/search`) |

### 🔎 Search index

With `SEARCH_ENABLED=true` the API creates the index on start and indexes files as they are uploaded, renamed, shared,
moved, trashed or annotated. To index the files that already exist (or after a mapping change), rebuild it:

```bash
npm run search:reindex   # builds a new versioned index, then swaps the alias to it
```

### ⚠️ Behaviour change: deleting a file

`DELETE /pdf-files/:id` now moves the file to **Trash** (restorable for 30 days). Deleting forever is
`DELETE /trash/items`, and a daily job purges Trash items older than 30 days.

### 🧪 Checks

```bash
npm run lint       # ESLint
npm test           # Jest unit tests
npm run test:cov   # with coverage
npm run test:e2e   # e2e (test/jest-e2e.json)
```

See [`/docs`](../docs) for the behaviour of each feature.
