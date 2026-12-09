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
| `ELASTICSEARCH_NODE` | Elasticsearch URL, e.g. `http://localhost:9200`. Not used by the code yet |
| `JWT_SECRET`                                                                | Secret key for signing JWT tokens                                                                                                                                                                        |
| `JWT_ACCESS_TOKEN_EXPIRED`                                                  | JWT access token expiry time, e.g., `30m`                                                                                                                                                                |
| `MAIL_USER`, `MAIL_PASSWORD`                                                | Gmail account and app password. See [Google Support](https://support.google.com/accounts/answer/185833?hl=vi) and [Google Security](https://myaccount.google.com/security)                               |
| `GOOGLE_CLIENT_ID`, `GOOGLE_SECRET`, `GOOGLE_CALLBACK_URL`                  | Google OAuth2 credentials. Follow [Google OAuth Guide](https://developers.google.com/identity/protocols/oauth2/web-server) and create credentials at [Google Console](https://console.cloud.google.com/) |
| `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_S3_BUCKET` | AWS S3 configuration. Go to [AWS S3 Console](https://console.aws.amazon.com/s3) to set up your bucket                                                                                                    |

### 🔌 Services

These are not configured through `.env` yet. Both are hard-coded to `localhost` with the default ports (start them with `npm run infra:up` from the repo root).

| Service | Address | Used for |
| --- | --- | --- |
| Redis | `localhost:6379` | Presigned S3 download URL cache, Nest microservice transport |
| RabbitMQ | `amqp://localhost:5672`, queue `send_email` | Activation and invitation emails (`mail/email.consumer.ts`) |

### 🧪 Checks

```bash
npm run lint       # ESLint
npm test           # Jest unit tests
npm run test:cov   # with coverage
npm run test:e2e   # e2e (test/jest-e2e.json)
```

See [`/docs`](../docs) for the behaviour of each feature.
