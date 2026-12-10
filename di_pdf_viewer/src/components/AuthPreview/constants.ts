import { PreviewCollaborator, PreviewSection } from './types';

/** Sample content for the decorative sign-in preview. None of it is real data. */

export const PREVIEW_PAGE = { current: 2, total: 6 } as const;

export const PREVIEW_COMMENT = { author: 'Vu Le', initials: 'VL', time: '2 min' } as const;

export const PREVIEW_CURSOR_NAME = 'Gia Bao';

export const PREVIEW_COLLABORATORS: PreviewCollaborator[] = [
  { initials: 'VL', className: 'bg-primary text-primary-foreground' },
  { initials: 'GB', className: 'bg-chart-2 text-white' },
  { initials: 'AN', className: 'bg-muted text-muted-foreground' },
];

/** Clause 4.2 carries the highlight + comment; clause 5.1 carries the second cursor. */
export const PREVIEW_HIGHLIGHT = '4.2 Payment is due within 15 days of the invoice date.';

export const PREVIEW_PAYMENT: PreviewSection = {
  heading: '4. Payment terms',
  clauses: [
    '4.1 The Client pays the fees set out in Schedule A for each month of service.',
    // 4.2 is rendered separately (PREVIEW_HIGHLIGHT).
    '4.3 Late payments accrue interest at 1% per month until settled in full.',
  ],
};

export const PREVIEW_TERM: PreviewSection = {
  heading: '5. Term and termination',
  clauses: [
    '5.1 This agreement starts on the effective date and runs for twelve months.',
    '5.2 Either party may end it with 30 days written notice to the other party.',
  ],
};

/** Name signed on the page when the guest home's demo shows the Sign tool. */
export const PREVIEW_SIGNER = 'Minh Tran';
