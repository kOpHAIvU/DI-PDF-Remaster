/** `GET /api/version`: which build is running, to compare against a commit or a deploy. */
export interface AppVersion {
  name: string;
  version: string;
  /** Short commit hash: GIT_COMMIT (Docker builds) or RENDER_GIT_COMMIT (Render), else `unknown`. */
  commit: string;
  /** `version+commit`, the same label the viewer logs and CI shows. */
  label: string;
  /** When the build was made (BUILT_AT), or null when the platform does not say. */
  builtAt: string | null;
  /** When this process started. */
  startedAt: string;
  node: string;
}
