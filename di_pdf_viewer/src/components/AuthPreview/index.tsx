import { faFilePdf } from '@fortawesome/free-regular-svg-icons';
import { faArrowPointer } from '@fortawesome/free-solid-svg-icons';
import { Avatar, AvatarFallback, cn, Icon } from '@vulh/dsys';

import { SIGNATURE_FONTS, SIGNATURE_INKS } from '~/constants/annotationImages';
import { useTranslation } from '~/hooks/useTranslation';

import {
  PREVIEW_COLLABORATORS,
  PREVIEW_COMMENT,
  PREVIEW_CURSOR_NAME,
  PREVIEW_HIGHLIGHT,
  PREVIEW_PAGE,
  PREVIEW_PAYMENT,
  PREVIEW_SIGNER,
  PREVIEW_TERM,
} from './constants';
import { AuthPreviewProps } from './types';

/**
 * Decorative "what DI-PDF does" panel beside (left of) the sign-in form: a PDF page with a highlight, a teammate's comment,
 * a second cursor and a sharing line. Static, hidden from assistive tech and keyboard focus.
 *
 * `tool` picks which annotation the page shows (the guest home's demo); the sign-in page keeps the default, `note`.
 *
 * Geometry: the page is 460 × 560. Below 1440 px the comment card overlaps the page's right edge (group = 520 px);
 * at `lg` the group is scaled to 80 % (416 × 448). From 1440 px the card sits beside the page and the whole stack
 * shifts left so page + card stay centred. The `card` variant (guest home demo) stays at 80 % so the whole demo fits
 * the first screen beside the hero copy.
 */
function AuthPreview({ className, tool = 'note', variant = 'panel' }: AuthPreviewProps) {
  const { t } = useTranslation();
  const showNote = tool === 'note';
  const showHighlight = tool === 'highlight' || showNote;
  const wide = variant === 'panel';

  return (
    <aside
      aria-hidden="true"
      inert
      className={cn(
        'm-4 mr-0 flex-col items-center justify-center overflow-hidden rounded-2xl border bg-muted select-none',
        className,
      )}
    >
      <div className={cn('flex w-[416px] flex-col gap-5', wide && 'xl:w-[460px] min-[1440px]:-translate-x-[144px]')}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2 text-sm font-medium text-foreground">
            <Icon icon={faFilePdf} className="text-muted-foreground" />
            <span className="truncate">{t('authPreview.fileName')}</span>
          </div>
          <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
            {t('authPreview.page', { current: PREVIEW_PAGE.current, total: PREVIEW_PAGE.total })}
          </span>
        </div>

        <div className={cn('relative h-[448px] w-[416px]', wide && 'xl:h-[560px] xl:w-[460px]')}>
          <div
            className={cn(
              'absolute top-0 left-0 h-[560px] w-[520px] origin-top-left scale-[0.8]',
              wide && 'xl:scale-100',
            )}
          >
            {/* Paper stays white in both themes. */}
            <div className="h-[560px] w-[460px] rounded-sm bg-white px-12 py-14 text-[11.5px]/[1.7] text-neutral-900 shadow-[0_1px_2px_rgb(0_0_0/0.05),0_8px_24px_rgb(0_0_0/0.06)]">
              <p className="mb-2 font-semibold">{PREVIEW_PAYMENT.heading}</p>
              <p className="mb-2">{PREVIEW_PAYMENT.clauses[0]}</p>

              <div className="relative mb-2">
                <p>
                  {showHighlight ? (
                    <mark className="rounded-xs bg-warning/40 text-inherit">{PREVIEW_HIGHLIGHT}</mark>
                  ) : (
                    PREVIEW_HIGHLIGHT
                  )}
                </p>
                {showNote && (
                  <>
                    <span className="absolute top-1 -right-7 z-10 size-3.5 rounded-full bg-primary ring-2 ring-white" />
                    {/* Connector: vertical down to the overlapping card, horizontal to the side card from 1440 px. */}
                    <span
                      className={cn(
                        'absolute top-[18px] left-[385px] z-10 h-[34px] w-px bg-primary/50',
                        wide &&
                          'min-[1440px]:top-[11px] min-[1440px]:left-[392px] min-[1440px]:h-px min-[1440px]:w-[68px]',
                      )}
                    />
                    <div
                      className={cn(
                        // z-10: the clauses after it are positioned too and would otherwise paint over the card.
                        'absolute top-[52px] z-10 flex w-60 flex-col gap-2 rounded-xl border bg-card p-3 text-card-foreground shadow',
                        // In a card the page's right edge is the frame's edge, so the comment stays on the paper.
                        wide ? 'left-[232px] min-[1440px]:-top-2 min-[1440px]:left-[460px]' : 'left-[200px]',
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <Avatar className="size-6">
                          <AvatarFallback className="bg-primary text-[10px] font-medium text-primary-foreground">
                            {PREVIEW_COMMENT.initials}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm font-medium">{PREVIEW_COMMENT.author}</span>
                        <span className="text-xs text-muted-foreground">{PREVIEW_COMMENT.time}</span>
                      </div>
                      <p className="text-sm">{t('authPreview.comment')}</p>
                    </div>
                  </>
                )}
              </div>

              <div className="relative mb-5">
                <p>{PREVIEW_PAYMENT.clauses[1]}</p>
                {tool === 'draw' && (
                  <span className="absolute -inset-x-3 -inset-y-2 rounded-[50%] border-2 border-destructive" />
                )}
              </div>

              <p className="mb-2 font-semibold">{PREVIEW_TERM.heading}</p>
              <div className="relative mb-2">
                <p>{PREVIEW_TERM.clauses[0]}</p>
                <span className="absolute top-3 left-44 flex items-start">
                  <Icon icon={faArrowPointer} className="size-3.5 text-chart-2" />
                  <span className="mt-3 -ml-0.5 rounded-sm bg-chart-2 px-1.5 py-0.5 text-[10px] leading-none font-medium text-white">
                    {PREVIEW_CURSOR_NAME}
                  </span>
                </span>
              </div>
              <p className="mb-6">{PREVIEW_TERM.clauses[1]}</p>

              {tool === 'sign' && (
                <div className="relative mb-6 w-48 border-t border-neutral-400 pt-1 text-[10px] text-neutral-500">
                  <span
                    className="absolute bottom-4 left-2 text-[26px] leading-none"
                    style={{ fontFamily: SIGNATURE_FONTS[0], color: SIGNATURE_INKS[1] }}
                  >
                    {PREVIEW_SIGNER}
                  </span>
                  {t('authPreview.signature')}
                </div>
              )}

              {/* Rest of the page, as text lines. */}
              <div className="flex flex-col gap-2.5">
                <span className="h-1.5 w-full rounded-full bg-neutral-200" />
                <span className="h-1.5 w-11/12 rounded-full bg-neutral-200" />
                <span className="h-1.5 w-4/5 rounded-full bg-neutral-200" />
                <span className="h-1.5 w-2/3 rounded-full bg-neutral-200" />
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex -space-x-1">
            {PREVIEW_COLLABORATORS.map(({ initials, className: fill }) => (
              <Avatar key={initials} className="size-8 ring-2 ring-background">
                <AvatarFallback className={cn('text-[10px] font-medium', fill)}>{initials}</AvatarFallback>
              </Avatar>
            ))}
          </div>
          <span className="text-sm text-muted-foreground">
            {t('authPreview.shared', { count: PREVIEW_COLLABORATORS.length })}
          </span>
        </div>
      </div>
    </aside>
  );
}

export default AuthPreview;
