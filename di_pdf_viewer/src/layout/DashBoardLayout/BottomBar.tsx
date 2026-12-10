import { cn, Icon } from '@vulh/dsys';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { useTranslation } from '~/hooks/useTranslation';

import { BOTTOM_BAR_ITEMS } from './constants';

/** Phone navigation below `md` (design spec 4 and board 6): 56 px, four destinations. */
export function BottomBar() {
  const { t } = useTranslation();
  const pathname = usePathname();

  return (
    <nav
      aria-label={t('nav.label')}
      className="fixed inset-x-0 bottom-0 z-20 flex h-14 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {BOTTOM_BAR_ITEMS.map((item) => {
        const active = item.match(pathname);
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex flex-1 flex-col items-center justify-center gap-1 text-[11px] outline-none focus-visible:bg-accent',
              active ? 'font-medium text-primary' : 'text-muted-foreground',
            )}
          >
            <Icon icon={item.icon} className="size-5" />
            {t(item.labelKey)}
          </Link>
        );
      })}
    </nav>
  );
}
