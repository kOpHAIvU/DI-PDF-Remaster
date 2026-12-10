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
