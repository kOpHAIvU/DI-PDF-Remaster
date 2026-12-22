/** `GET /api/version`: which build is running, to compare against a commit or a deploy. */
export interface AppVersion {
  name: string;
  /** `production-<n>` on production (APP_VERSION, else the release file), `dev` elsewhere. */
  version: string;
  /** Short commit hash: GIT_COMMIT (Docker builds) or RENDER_GIT_COMMIT (Render), else `unknown`. */
  commit: string;
  /** `production-<n>` or `dev+commit`, the same label the viewer logs and CI shows. */
  label: string;
  /** When the build was made (BUILT_AT), or null when the platform does not say. */
  builtAt: string | null;
  startedAt: string;
  node: string;
}
