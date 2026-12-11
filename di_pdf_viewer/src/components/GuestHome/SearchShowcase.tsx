import { faFileLines, faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';
import { Card, Heading, Icon, Kbd, Text } from '@vulh/dsys';

import { Highlighted } from '~/components/Highlighted';
import { useTranslation } from '~/hooks/useTranslation';
import { modifierKeyLabel } from '~/utils/keyboard';

import { SHOWCASE_FILES, SHOWCASE_QUERY, SHOWCASE_SNIPPET } from './constants';

/**
 * "Find the PDF from one sentence you remember" (first-visit design spec 4): the copy, and a picture of the search
 * palette as it looks in the app. The picture is hidden from assistive tech; a sentence describes it instead.
 */
export function SearchShowcase() {
  const { t } = useTranslation();

  return (
    <section aria-labelledby="guest-search-title" className="flex flex-wrap items-center gap-10">
      <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-3.5">
        <Heading id="guest-search-title" level={2} size="xl" className="scroll-mt-8">
          {t('guestHome.search.title')}
        </Heading>
        <Text size="base" variant="muted" className="leading-relaxed">
          {t('guestHome.search.body', { shortcut: `${modifierKeyLabel()} K` })}
        </Text>
        <span className="sr-only">{t('guestHome.search.pictureLabel')}</span>
      </div>

      <Card aria-hidden="true" className="min-w-0 flex-[1_1_520px] gap-0 overflow-hidden py-0 shadow-md select-none">
        <div className="flex items-center gap-2.5 border-b px-3.5 py-3">
          <Icon icon={faMagnifyingGlass} className="text-muted-foreground" />
          <span className="flex-1">{SHOWCASE_QUERY}</span>
          <Kbd>{modifierKeyLabel()} K</Kbd>
        </div>
        <Text size="xs" weight="semibold" variant="muted" className="px-3.5 pt-2 pb-1">
          {t('search.files')}
        </Text>
        {SHOWCASE_FILES.map((file) => (
          <div key={file.name} className="flex items-center justify-between gap-3 px-3.5 py-2 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <Icon icon={faFileLines} className="text-muted-foreground" />
              <Highlighted value={file.name} className="truncate" />
              {file.page && (
                <span className="shrink-0 text-muted-foreground">· {t('search.page', { page: file.page })}</span>
              )}
            </span>
            <span className="shrink-0 text-muted-foreground">
              {file.location.kind === 'mine'
                ? `${t('nav.myFiles')} / ${file.location.folder}`
                : t('search.sharedBy', { name: file.location.owner })}
            </span>
          </div>
        ))}
        <div className="mx-3.5 mb-2.5 rounded-md bg-muted px-2.5 py-2 text-sm text-muted-foreground">
          “<Highlighted value={SHOWCASE_SNIPPET} />”
        </div>
        <div className="flex justify-between gap-3 border-t bg-accent px-3.5 py-2.5 text-sm text-accent-foreground">
          <span>{t('search.inText', { q: SHOWCASE_QUERY })}</span>
          <span>Enter</span>
        </div>
      </Card>
    </section>
  );
}
