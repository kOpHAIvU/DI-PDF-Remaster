import { Badge, Text } from '@vulh/dsys';
import Link from 'next/link';

import { Highlighted } from '~/components/Highlighted';
import { ROUTES } from '~/constants/routes';
import { useTranslation } from '~/hooks/useTranslation';
import { AccessBadge } from '~/views/DashBoard/components/AccessBadge';
import { DocumentPreview } from '~/views/DashBoard/components/DocumentPreview';

import { SearchResultRowProps } from './types';

/**
 * One result: preview, highlighted name, access, where it is, and up to two matches. A match opens
 * the viewer on its page.
 */
export function SearchResultRow({ item, q, meId }: SearchResultRowProps) {
  const { t } = useTranslation();
  const isMine = item.owner.id === meId;
  const location = isMine
    ? [t('nav.myFiles'), ...item.folderPath.map((folder) => folder.name)].join(' / ')
    : t('search.sharedOwnedBy', { name: item.owner.fullName });

  return (
    <li className="flex gap-4 border-t py-4 first:border-t-0">
      <DocumentPreview src={item.thumbnailUrl} variant="thumb" className="hidden h-[68px] w-[52px] shrink-0 sm:flex" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href={ROUTES.FILE.detail(item.fileId)}
            aria-label={item.fileName}
            className="truncate font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            {item.nameHighlight ? <Highlighted value={item.nameHighlight} /> : item.fileName}
          </Link>
          <AccessBadge row={item} className="shrink-0" />
        </div>
        <Text size="xs" variant="muted" className="truncate">
          {location}
          {item.textStatus === 'empty' && ` · ${t('search.scanned')}`}
          {item.textStatus === 'ocr' && ` · ${t('search.recognised')}`}
        </Text>
        {item.matches.length > 0 && (
          <ul className="mt-1 flex flex-col gap-1.5">
            {item.matches.map((match) => (
              <li key={`${match.kind}:${match.page}`}>
                <Link
                  href={ROUTES.FILE.atPage(item.fileId, match.page, q)}
                  className="flex items-start gap-2 rounded-md text-sm leading-normal outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Badge variant="secondary" className="mt-0.5 shrink-0">
                    {match.kind === 'note'
                      ? t('search.note', { author: match.author ?? t('search.someone'), page: match.page })
                      : t('search.page', { page: match.page })}
                  </Badge>
                  <Highlighted value={match.snippet} className="min-w-0 break-words" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}
