import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@vulh/dsys';
import Link from 'next/link';
import { Fragment } from 'react';

import { ROUTES } from '~/constants/routes';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';
import { FolderRef } from '~/services/types';

import { BREADCRUMB_MAX } from './constants';

/** My documents › Finance › 2026 Reports. Past `BREADCRUMB_MAX` ancestors the middle ones go into a menu. */
export function FilesBreadcrumb({ ancestors, current }: { ancestors: FolderRef[]; current: string }) {
  const { t } = useTranslation();
  const { navigate } = useAppNavigate();
  const folded = ancestors.length > BREADCRUMB_MAX ? ancestors.slice(0, -1) : [];
  const shown = ancestors.length > BREADCRUMB_MAX ? ancestors.slice(-1) : ancestors;

  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link href={ROUTES.FILES}>{t('nav.myFiles')}</Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        {folded.length > 0 && (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <DropdownMenu>
                <DropdownMenuTrigger aria-label={t('folder.showPath')}>
                  <BreadcrumbEllipsis />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {folded.map((folder) => (
                    <DropdownMenuItem key={folder.id} onSelect={() => navigate(ROUTES.FOLDER(folder.id))}>
                      {folder.name}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </BreadcrumbItem>
          </>
        )}
        {shown.map((folder) => (
          <Fragment key={folder.id}>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href={ROUTES.FOLDER(folder.id)}>{folder.name}</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
          </Fragment>
        ))}
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>{current}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}
