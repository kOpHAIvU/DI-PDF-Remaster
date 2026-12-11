import { faXmark } from '@fortawesome/free-solid-svg-icons';
import {
  Badge,
  Button,
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  Icon,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@vulh/dsys';

import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useTranslation } from '~/hooks/useTranslation';

import { REVIEW_PANEL_WIDTH_PX, TAB_LIST_CLASS, TAB_TRIGGER_CLASS } from './constants';
import { ReviewPanelProps, ReviewTab } from './types';

/** The tabs and their content, the same in every layout. */
function ReviewTabs({
  tab,
  onTabChange,
  showHistory,
  annotationCount,
  annotations,
  history,
}: Omit<ReviewPanelProps, 'open' | 'onOpenChange'>) {
  const { t } = useTranslation();
  return (
    <Tabs
      value={showHistory ? tab : 'annotations'}
      onValueChange={(value) => onTabChange(value as ReviewTab)}
      className="flex min-h-0 flex-1 flex-col gap-3"
    >
      <TabsList className={TAB_LIST_CLASS}>
        <TabsTrigger value="annotations" className={TAB_TRIGGER_CLASS}>
          {t('viewer.review.annotations')}
          <Badge variant="secondary" className="h-5 min-w-5 rounded-full px-1.5 tabular-nums">
            {annotationCount}
          </Badge>
        </TabsTrigger>
        {showHistory && (
          <TabsTrigger value="history" className={TAB_TRIGGER_CLASS}>
            {t('viewer.review.history')}
          </TabsTrigger>
        )}
      </TabsList>
      <TabsContent value="annotations" className="flex min-h-0 flex-col">
        {annotations}
      </TabsContent>
      {showHistory && (
        <TabsContent value="history" className="flex min-h-0 flex-col">
          {history}
        </TabsContent>
      )}
    </Tabs>
  );
}

/**
 * The Review panel (plan 5.4, 7.5): Annotations and History in one place, opened from the header's Review button or
 * C. Docked on the right from `lg` (a landmark beside the document, not a floating surface), a sheet on tablets and a
 * bottom drawer on phones.
 */
export function ReviewPanel({ open, onOpenChange, ...tabs }: ReviewPanelProps) {
  const { t } = useTranslation();
  const { lg, md } = useBreakpoint();
  const title = t('viewer.review.title');
  const description = t('viewer.review.description');

  if (lg) {
    if (!open) return null;
    return (
      <aside
        aria-label={title}
        className="flex h-full shrink-0 flex-col border-l bg-card pt-2"
        style={{ width: REVIEW_PANEL_WIDTH_PX }}
      >
        <div className="flex items-center justify-between gap-2 px-3">
          <h2 className="text-sm font-semibold">{title}</h2>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('viewer.review.close')}
            onClick={() => onOpenChange(false)}
          >
            <Icon icon={faXmark} />
          </Button>
        </div>
        <ReviewTabs {...tabs} />
      </aside>
    );
  }

  if (md) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="flex w-[360px] flex-col gap-2 p-0 pt-2 sm:max-w-[360px]">
          <SheetHeader className="px-3 py-2">
            <SheetTitle>{title}</SheetTitle>
            <SheetDescription className="sr-only">{description}</SheetDescription>
          </SheetHeader>
          <ReviewTabs {...tabs} />
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="flex h-[80vh] flex-col">
        <DrawerHeader className="py-2">
          <DrawerTitle>{title}</DrawerTitle>
          <DrawerDescription className="sr-only">{description}</DrawerDescription>
        </DrawerHeader>
        <ReviewTabs {...tabs} />
      </DrawerContent>
    </Drawer>
  );
}
