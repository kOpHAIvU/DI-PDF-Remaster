import { cn, Icon, Label, RadioGroup, RadioGroupItem, Text } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { GENERAL_ACCESS_OPTIONS } from './constants';
import { GeneralAccess as GeneralAccessValue, GeneralAccessProps } from './types';

/** "General access": two radio cards, Restricted and Anyone with the link (spec 6.6, item 4). */
export function GeneralAccess({ value, onChange }: GeneralAccessProps) {
  const { t } = useTranslation();

  return (
    <section className="flex flex-col gap-2">
      <Text weight="semibold" id="share-general-access">
        {t('sharing.general')}
      </Text>
      <RadioGroup
        value={value}
        onValueChange={(next) => onChange(next as GeneralAccessValue)}
        aria-labelledby="share-general-access"
        className="grid grid-cols-1 gap-2 sm:grid-cols-2"
      >
        {GENERAL_ACCESS_OPTIONS.map((option) => {
          const checked = option.value === value;
          return (
            <Label
              key={option.value}
              htmlFor={`share-access-${option.value}`}
              className={cn(
                'flex cursor-pointer items-center gap-3 rounded-[10px] border p-3 font-normal transition-colors',
                checked ? 'border-primary bg-primary/6 ring-1 ring-primary' : 'hover:bg-accent/50',
              )}
            >
              <span
                className={cn('flex size-8 shrink-0 items-center justify-center rounded-full', option.iconClassName)}
              >
                <Icon icon={option.icon} size="sm" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-semibold">{t(option.labelKey)}</span>
                <span className="text-xs text-muted-foreground">{t(option.descriptionKey)}</span>
              </span>
              <RadioGroupItem id={`share-access-${option.value}`} value={option.value} className="sr-only" />
            </Label>
          );
        })}
      </RadioGroup>
    </section>
  );
}
