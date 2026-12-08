import { faCircleInfo, faCopy, faLink } from '@fortawesome/free-solid-svg-icons';
import {
  Button,
  Icon,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Text,
  toast,
  ToggleGroup,
  ToggleGroupItem,
} from '@vulh/dsys';
import { useRef, useState } from 'react';

import { useTranslation } from '~/hooks/useTranslation';
import { ACCESS } from '~/services/types';
import { buildShareLink } from '~/utils/file';

import { LINK_OPTIONS, SHARE_TOAST_MS } from './constants';
import { LinkCardProps } from './types';

/** One card for both links: pick Viewer or Editor, see the link, copy it (spec 6.6, item 5). */
export function LinkCard({ fileId, links }: LinkCardProps) {
  const { t } = useTranslation();
  const [linkAccess, setLinkAccess] = useState<ACCESS.VIEW | ACCESS.EDIT>(ACCESS.VIEW);
  const inputRef = useRef<HTMLInputElement>(null);
  const option = LINK_OPTIONS.find((item) => item.value === linkAccess) ?? LINK_OPTIONS[0];
  const token = links.find((link) => link.access === linkAccess)?.token;
  const url = buildShareLink(fileId, token);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast(t('sharing.toast.copied'), { description: t(option.copiedKey), duration: SHARE_TOAST_MS });
    } catch {
      inputRef.current?.select();
      toast.error(t('sharing.toast.copyFailed'), { duration: SHARE_TOAST_MS });
    }
  };

  return (
    <div className="flex flex-col gap-2 rounded-[10px] border bg-card p-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={linkAccess}
          onValueChange={(value) => value && setLinkAccess(value as ACCESS.VIEW | ACCESS.EDIT)}
          aria-label={t('sharing.whichLink')}
          className="shrink-0"
        >
          {LINK_OPTIONS.map((item) => (
            <ToggleGroupItem key={item.value} value={item.value} className="h-8 gap-1.5 px-3">
              <Icon icon={item.icon} size="xs" />
              {t(item.labelKey)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <InputGroup className="h-8 min-w-0 flex-1 bg-muted">
            <InputGroupAddon>
              <Icon icon={faLink} size="xs" />
            </InputGroupAddon>
            <InputGroupInput
              ref={inputRef}
              readOnly
              value={url}
              aria-label={t(option.labelKey)}
              className="truncate font-mono text-[13px]"
              onFocus={(event) => event.currentTarget.select()}
              onClick={(event) => event.currentTarget.select()}
            />
          </InputGroup>
          <Button size="sm" className="shrink-0" onClick={() => void copy()}>
            <Icon icon={faCopy} />
            {t('sharing.copy')}
          </Button>
        </div>
      </div>
      <Text variant="muted" size="xs" className="flex items-start gap-1.5">
        <Icon icon={faCircleInfo} className="mt-0.5 size-3 shrink-0" />
        {t(option.helpKey)}
      </Text>
    </div>
  );
}
