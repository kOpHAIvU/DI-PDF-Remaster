import { Button, Field, FieldError, FieldLabel, Input } from '@vulh/dsys';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';

import { useTranslation } from '~/hooks/useTranslation';
import { parseSharedLink } from '~/utils/sharedLink';

/**
 * "Someone sent you a link?" (first-visit plan R3): opens a pasted share link of this app. Anything else shows an
 * error under the field and goes nowhere.
 */
export function SharedLinkField() {
  const { t } = useTranslation();
  const router = useRouter();
  const [value, setValue] = useState('');
  const [invalid, setInvalid] = useState(false);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const path = parseSharedLink(value, window.location.origin);
    if (!path) {
      setInvalid(true);
      return;
    }
    router.push(path);
  };

  return (
    <form onSubmit={submit} noValidate className="scroll-mt-8 rounded-xl bg-muted p-4 sm:px-5">
      <Field data-invalid={invalid || undefined}>
        <FieldLabel htmlFor="guest-shared-link">{t('guestHome.sharedLink.label')}</FieldLabel>
        <div className="flex flex-wrap gap-3">
          <Input
            id="guest-shared-link"
            type="url"
            inputMode="url"
            autoComplete="off"
            value={value}
            placeholder={t('guestHome.sharedLink.placeholder')}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? 'guest-shared-link-error' : undefined}
            onChange={(event) => {
              setValue(event.target.value);
              setInvalid(false);
            }}
            className="min-w-0 flex-[1_1_280px] scroll-mt-16 bg-card"
          />
          <Button type="submit" variant="outline">
            {t('guestHome.sharedLink.open')}
          </Button>
        </div>
        {invalid && <FieldError id="guest-shared-link-error">{t('guestHome.sharedLink.invalid')}</FieldError>}
      </Field>
    </form>
  );
}
