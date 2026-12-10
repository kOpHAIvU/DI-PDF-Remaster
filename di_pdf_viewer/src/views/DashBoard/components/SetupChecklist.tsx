import { faCheck } from '@fortawesome/free-solid-svg-icons';
import {
  Button,
  Card,
  cn,
  Heading,
  Icon,
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
  Progress,
  Text,
} from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { SetupChecklistProps } from './types';

/**
 * "Get set up" on Recent (first-visit design spec 5): five first steps with a progress bar. A step ticks itself when
 * the user has done it; its button starts it. Hide (or Close once all are done) removes the card for good.
 */
export function SetupChecklist({ steps, doneCount, allDone, onHide }: SetupChecklistProps) {
  const { t } = useTranslation();
  const progressLabel = t('onboarding.progress', { done: doneCount, total: steps.length });

  return (
    <Card role="region" aria-labelledby="setup-checklist-title" className="gap-4 px-5 py-5">
      <div className="flex flex-wrap items-center gap-3">
        <Heading id="setup-checklist-title" level={2} size="md">
          {t('onboarding.title')}
        </Heading>
        <Text variant="muted">{progressLabel}</Text>
        <Progress
          value={(doneCount / steps.length) * 100}
          aria-label={t('onboarding.progressLabel')}
          getValueLabel={() => progressLabel}
          className="w-30"
        />
        <Button variant="ghost" size="sm" className="ml-auto" onClick={onHide}>
          {allDone ? t('common.close') : t('onboarding.hide')}
        </Button>
      </div>

      {allDone ? (
        <Text role="status" size="base">
          {t('onboarding.allSet')}
        </Text>
      ) : (
        <ol className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-2.5">
          {steps.map((step, index) => (
            <li key={step.id} className="flex">
              <Item variant="outline" size="sm" className="w-full flex-nowrap items-start">
                <ItemMedia
                  className={cn(
                    'size-6 rounded-full text-xs font-semibold',
                    step.done ? 'bg-success text-success-foreground' : 'border-2 text-muted-foreground',
                  )}
                >
                  {step.done ? <Icon icon={faCheck} className="size-3" /> : index + 1}
                </ItemMedia>
                <ItemContent className="gap-1">
                  <ItemTitle className={cn(step.done && 'text-muted-foreground line-through')}>
                    {t(`onboarding.steps.${step.id}.title`)}
                    {step.done && <span className="sr-only">, {t('onboarding.done')}</span>}
                  </ItemTitle>
                  <ItemDescription>{t(`onboarding.steps.${step.id}.description`)}</ItemDescription>
                  {!step.done && step.onAction && (
                    <Button variant="outline" size="sm" className="mt-1 self-start" onClick={step.onAction}>
                      {t(`onboarding.steps.${step.id}.action`)}
                    </Button>
                  )}
                </ItemContent>
              </Item>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
