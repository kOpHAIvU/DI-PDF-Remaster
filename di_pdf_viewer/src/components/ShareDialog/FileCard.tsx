import { DialogTitle, DrawerTitle, Text } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { FileCardProps } from './types';

/** The dialog's header: what is being shared (spec 6.6, item 1). The title names the file for screen readers too. */
export function FileCard({ fileName, preview, inDrawer }: FileCardProps) {
  const Title = inDrawer ? DrawerTitle : DialogTitle;
  const { t } = useTranslation();
  const meta = preview?.pageCount ? t('sharing.fileMeta', { count: preview.pageCount }) : t('sharing.fileMetaNoPages');

  return (
    <div className="flex min-w-0 items-center gap-3 pr-8">
      <div className="relative h-[52px] w-10 shrink-0 overflow-hidden rounded-md border bg-white shadow-xs">
        {preview?.thumbnailUrl ? (
          // A blob: or presigned URL that next/image can't optimise.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview.thumbnailUrl} alt="" className="size-full object-cover object-top" />
        ) : (
          <div className="flex flex-col gap-1 p-1.5 pt-2" aria-hidden>
            <span className="h-0.5 w-full rounded bg-neutral-300" />
            <span className="h-0.5 w-4/5 rounded bg-neutral-300" />
            <span className="h-0.5 w-full rounded bg-neutral-300" />
            <span className="h-0.5 w-3/5 rounded bg-neutral-300" />
          </div>
        )}
        <span className="absolute bottom-0.5 left-0.5 rounded-xs bg-destructive px-0.5 text-[8px] leading-tight font-bold text-white">
          PDF
        </span>
      </div>
      <div className="flex min-w-0 flex-col gap-0.5">
        <Title className="truncate text-left text-lg leading-6 font-semibold">
          {t('sharing.title', { name: fileName })}
        </Title>
        <Text variant="muted" className="truncate text-[13px]">
          {meta}
        </Text>
      </div>
    </div>
  );
}
