/** First-visit checklist and guest home (docs/first-visit-experience.md, docs/design/first-visit-design-spec.md). */

/** localStorage key prefix; the user's id follows. Phase 1 keeps the checklist's state in this browser. */
export const ONBOARDING_KEY = 'di-pdf:onboarding:';

/** Checklist steps, in the order they are shown. */
export const ONBOARDING_STEPS = ['upload', 'markup', 'folder', 'search', 'share'] as const;

/** The query string parameter that carries a share link's token (`/file/<id>?shared=<token>`). */
export const SHARED_LINK_PARAM = 'shared';
