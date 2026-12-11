import {
  faCode,
  faCodeBranch,
  faFolder,
  faGlobe,
  faHighlighter,
  faMagnifyingGlass,
  faNoteSticky,
  faPen,
  faSignature,
  faStar,
  faTrashCan,
  faUserGroup,
} from '@fortawesome/free-solid-svg-icons';

import { PreviewTool } from '~/components/AuthPreview/types';
import { MARK_CLOSE, MARK_OPEN } from '~/constants/organize';

import { DemoTool, Feature, FooterColumn, ShowcaseFile } from './types';

/** The guest home's demo (first-visit design spec 4): tools in toolbar order, and the one shown first. */
export const DEMO_TOOLS: DemoTool[] = [
  { id: 'highlight', icon: faHighlighter },
  { id: 'note', icon: faNoteSticky },
  { id: 'draw', icon: faPen },
  { id: 'sign', icon: faSignature },
];

export const DEFAULT_DEMO_TOOL: PreviewTool = 'note';

/** Feature tiles, in order. Each says where the feature lives in the app. */
export const FEATURES: Feature[] = [
  { key: 'annotate', icon: faHighlighter },
  { key: 'share', icon: faUserGroup },
  { key: 'search', icon: faMagnifyingGlass },
  { key: 'folders', icon: faFolder },
  { key: 'starred', icon: faStar },
  { key: 'trash', icon: faTrashCan },
];

/** Sample content for the search showcase, a picture of the palette. None of it is real data. */
export const SHOWCASE_QUERY = 'payment due';

export const SHOWCASE_FILES: ShowcaseFile[] = [
  { name: `${MARK_OPEN}Payment${MARK_CLOSE} schedule 2027.pdf`, location: { kind: 'mine', folder: 'Finance' } },
  { name: 'Service agreement Q3.pdf', location: { kind: 'shared', owner: 'Vu Le' }, page: 2 },
];

export const SHOWCASE_SNIPPET = `4.2 ${MARK_OPEN}Payment${MARK_CLOSE} is ${MARK_OPEN}due${MARK_CLOSE} within 15 days of the invoice date.`;

/** Ids of the guest home's sections, for in-page links (the footer, the hero's "See what you get"). */
export const GUEST_SECTION = {
  hero: 'guest-title',
  sharedLink: 'guest-shared-link',
  search: 'guest-search-title',
  features: 'guest-features-title',
} as const;

/** The author's pages, linked from the guest footer's "Made by" column. */
export const CREATOR_LINKS = {
  portfolio: 'https://lehoangvu.netlify.app/',
  github: 'https://github.com/kOpHAIvU',
  source: 'https://github.com/kOpHAIvU/DI-PDF-Remaster',
} as const;

/** The guest footer's columns, in order. */
export const FOOTER_COLUMNS: FooterColumn[] = [
  {
    key: 'product',
    links: [
      { key: 'demo', href: `#${GUEST_SECTION.hero}` },
      { key: 'search', href: `#${GUEST_SECTION.search}` },
      { key: 'features', href: `#${GUEST_SECTION.features}` },
    ],
  },
  {
    key: 'account',
    links: [
      { key: 'createAccount', action: 'signUp' },
      { key: 'signIn', action: 'signIn' },
      { key: 'sharedLink', href: `#${GUEST_SECTION.sharedLink}` },
    ],
  },
  {
    key: 'madeBy',
    links: [
      { key: 'portfolio', url: CREATOR_LINKS.portfolio, icon: faGlobe },
      { key: 'github', url: CREATOR_LINKS.github, icon: faCode },
      { key: 'source', url: CREATOR_LINKS.source, icon: faCodeBranch },
    ],
  },
];

/** Footer links: quiet text that darkens on hover, with the app's focus ring. */
export const FOOTER_LINK_CLASS =
  'rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none';
