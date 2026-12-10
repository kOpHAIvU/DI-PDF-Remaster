/** What the page shows: the sign-in page uses the default, `note`; the guest home's demo switches between them. */
export type PreviewTool = 'highlight' | 'note' | 'draw' | 'sign';

export interface AuthPreviewProps {
  className?: string;
  /** Default `note`: the highlight with Vu Le's comment. */
  tool?: PreviewTool;
  /**
   * `panel` (default, sign-in page): from 1440 px the comment card moves beside the page. `card` (guest home demo):
   * the card always overlaps the page, so the preview never needs more than 520 px.
   */
  variant?: 'panel' | 'card';
}

export interface PreviewCollaborator {
  initials: string;
  /** Avatar fill + text classes (dsys tokens). */
  className: string;
}

export interface PreviewSection {
  heading: string;
  clauses: string[];
}
