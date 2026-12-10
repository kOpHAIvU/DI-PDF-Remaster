import { faMagnifyingGlass, faXmark } from '@fortawesome/free-solid-svg-icons';
import { Button, Icon, InputGroup, InputGroupAddon, InputGroupInput } from '@vulh/dsys';
import { useState } from 'react';

import { useTranslation } from '~/hooks/useTranslation';

import { SearchQueryFormProps } from './types';

/**
 * Phones only: the query on the results page, editable in place (Enter searches again with the same filters). The
 * bottom bar's Search opens this page, and the header has only an icon there. From `md` the header box shows the
 * query instead, so there is one search field on screen.
 */
export function SearchQueryForm({ q, onSubmit }: SearchQueryFormProps) {
  const { t } = useTranslation();
  const [value, setValue] = useState(q);

  return (
    <form
      role="search"
      className="mb-4 md:hidden"
      onSubmit={(event) => {
        event.preventDefault();
        if (value.trim()) onSubmit(value.trim());
      }}
    >
      <InputGroup className="h-11 max-w-2xl">
        <InputGroupAddon>
          <Icon icon={faMagnifyingGlass} />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          value={value}
          autoFocus={!q}
          enterKeyHint="search"
          placeholder={t('search.placeholder')}
          aria-label={t('search.open')}
          onChange={(event) => setValue(event.target.value)}
        />
        {value && (
          <InputGroupAddon align="inline-end">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={t('search.clear')}
              onClick={() => setValue('')}
            >
              <Icon icon={faXmark} />
            </Button>
          </InputGroupAddon>
        )}
      </InputGroup>
    </form>
  );
}
