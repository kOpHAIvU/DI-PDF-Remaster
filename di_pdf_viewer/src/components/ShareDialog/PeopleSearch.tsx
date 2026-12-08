import { faUserPlus, faXmark } from '@fortawesome/free-solid-svg-icons';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Command,
  CommandItem,
  CommandList,
  Icon,
  Kbd,
  Popover,
  PopoverAnchor,
  PopoverContent,
  Spinner,
  Text,
} from '@vulh/dsys';
import { useEffect, useId, useRef, useState } from 'react';

import { useDebouncedValue } from '~/hooks/useDebouncedValue';
import { useTranslation } from '~/hooks/useTranslation';
import { UserSummary } from '~/services/types';
import { userService } from '~/services/userService';
import { getAvatarUrl, orFallback } from '~/utils/user';

import { MAX_SEARCH_RESULTS, SEARCH_DEBOUNCE_MS } from './constants';
import { PeopleSearchProps } from './types';

/**
 * The invite field (spec 6.6, item 2): picked people become chips, results come from the server. cmdk handles the
 * arrow keys and Enter on the field; the results list sits in a popover anchored to it.
 */
export function PeopleSearch({ fileId, ownerId, people, chips, onAdd, onRemoveChip, inputRef }: PeopleSearchProps) {
  const { t } = useTranslation();
  const listId = useId();
  const anchorRef = useRef<HTMLDivElement>(null);
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<UserSummary[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const query = term.trim();
  const debounced = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);

  useEffect(() => {
    if (!debounced) {
      setResults([]);
      setIsSearching(false);
      return undefined;
    }
    let cancelled = false;
    setIsSearching(true);
    userService
      .searchUsers(fileId, debounced)
      .then((users) => {
        if (!cancelled) setResults(users);
      })
      .catch((error: unknown) => console.error('Search user error:', error))
      .finally(() => {
        if (!cancelled) setIsSearching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debounced, fileId]);

  // The owner is never listed (file-roles C4); people already picked as chips are left out.
  const visible = results
    .filter((user) => user._id !== ownerId && !chips.some((chip) => chip._id === user._id))
    .slice(0, MAX_SEARCH_RESULTS);
  const loading = isSearching || query !== debounced;
  const showList = open && query.length > 0;

  const pick = (user: UserSummary) => {
    onAdd(user);
    setTerm('');
    setResults([]);
    inputRef.current?.focus();
  };

  return (
    <Command shouldFilter={false} loop className="min-w-0 flex-1 overflow-visible bg-transparent">
      <Popover open={showList} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <div
            ref={anchorRef}
            className="flex min-h-10 min-w-0 flex-1 cursor-text flex-wrap items-center gap-1 rounded-md border border-input bg-background px-2.5 py-1 shadow-xs focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50"
            onClick={() => inputRef.current?.focus()}
          >
            <Icon icon={faUserPlus} size="sm" className="mr-1 text-muted-foreground" />
            {chips.map((chip) => {
              const name = orFallback(chip.fullName, chip.gmail);
              return (
                <span
                  key={chip._id}
                  className="flex h-6 max-w-full items-center gap-1 rounded-full bg-muted py-0.5 pr-0.5 pl-0.5 text-xs"
                >
                  <Avatar className="size-5">
                    <AvatarImage src={getAvatarUrl(chip.avatar)} alt="" />
                    <AvatarFallback />
                  </Avatar>
                  <span className="truncate font-medium">{name}</span>
                  <button
                    type="button"
                    className="flex size-5 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
                    aria-label={t('sharing.removePerson', { name })}
                    onClick={(event) => {
                      event.stopPropagation();
                      onRemoveChip(chip._id);
                      inputRef.current?.focus();
                    }}
                  >
                    <Icon icon={faXmark} className="size-3" />
                  </button>
                </span>
              );
            })}
            <input
              ref={inputRef}
              role="combobox"
              aria-expanded={showList}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-label={t('sharing.addPeople')}
              placeholder={chips.length === 0 ? t('sharing.addPeople') : undefined}
              value={term}
              className="h-7 min-w-[120px] flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              onChange={(event) => {
                setTerm(event.target.value);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onKeyDown={(event) => {
                if (event.key === 'Backspace' && term === '' && chips.length > 0) {
                  onRemoveChip(chips[chips.length - 1]._id);
                }
              }}
            />
            {loading && query && <Spinner label="" className="size-4 text-muted-foreground" />}
          </div>
        </PopoverAnchor>
        <PopoverContent
          align="start"
          className="w-(--radix-popover-trigger-width) min-w-[280px] p-1"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            if (anchorRef.current?.contains(event.target as Node)) event.preventDefault();
          }}
        >
          <CommandList id={listId} className="max-h-[320px]">
            {visible.map((user) => {
              const hasAccess = people.some((person) => person.userId === user._id);
              return (
                <CommandItem
                  key={user._id}
                  value={user._id}
                  disabled={hasAccess}
                  onSelect={() => pick(user)}
                  className="group gap-2.5 py-1.5"
                >
                  <Avatar className="size-7">
                    <AvatarImage src={getAvatarUrl(user.avatar)} alt="" />
                    <AvatarFallback />
                  </Avatar>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">{orFallback(user.fullName, t('common.noName'))}</span>
                    <span className="truncate text-xs text-muted-foreground">{user.gmail}</span>
                  </span>
                  {hasAccess ? (
                    <span className="shrink-0 text-xs text-muted-foreground">{t('sharing.hasAccess')}</span>
                  ) : (
                    <Kbd className="hidden group-data-[selected=true]:inline-flex">↵</Kbd>
                  )}
                </CommandItem>
              );
            })}
            {!loading && visible.length === 0 && (
              <Text variant="muted" className="px-2 py-4 text-center">
                {t('sharing.noResults', { query })}
              </Text>
            )}
          </CommandList>
          <Text variant="muted" size="xs" className="border-t px-2 pt-1.5 pb-1">
            {t('sharing.searchHelp')}
          </Text>
        </PopoverContent>
      </Popover>
    </Command>
  );
}
