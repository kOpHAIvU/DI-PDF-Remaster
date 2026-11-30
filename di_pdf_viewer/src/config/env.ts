/** Single place that reads `process.env` (CRA inlines `REACT_APP_*` at build time). */
export const ENV = {
  BE_URI: process.env.REACT_APP_BE_URI ?? '',
  FE_URI: process.env.REACT_APP_FE_URI ?? window.location.origin,
  SOCKET_URI: process.env.REACT_APP_SOCKET_URI ?? '',
  GOOGLE_CLIENT_ID: process.env.REACT_APP_GOOGLE_CLIENT_ID ?? '',
  GOOGLE_API_KEY: process.env.REACT_APP_GOOGLE_API_KEY ?? '',
  LICENSE_KEY: process.env.REACT_APP_LICENSE_KEY,
} as const;
