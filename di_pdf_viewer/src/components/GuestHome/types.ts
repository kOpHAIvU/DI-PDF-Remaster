import { IconDefinition } from '@fortawesome/fontawesome-svg-core';

import { PreviewTool } from '~/components/AuthPreview/types';

export interface DemoTool {
  id: PreviewTool;
  icon: IconDefinition;
}

/** A feature tile: copy comes from `guestHome.features.<key>.*`. */
export interface Feature {
  key: string;
  icon: IconDefinition;
}

/** A file row in the search showcase. `name` may hold `<mark>` around the matched words, as search results do. */
export interface ShowcaseFile {
  name: string;
  /** "My documents / Finance" or the owner of a file shared with you. */
  location: { kind: 'mine'; folder: string } | { kind: 'shared'; owner: string };
  page?: number;
}

/** A footer link: an in-page section (`href="#id"`), an action (sign up, sign in), or another site (new tab). */
export type FooterLink =
  | { key: string; href: string }
  | { key: string; action: 'signUp' | 'signIn' }
  | { key: string; url: string; icon: IconDefinition };

/** A footer column: its heading key and links, copy from `guestHome.footer.*`. */
export interface FooterColumn {
  key: string;
  links: FooterLink[];
}
