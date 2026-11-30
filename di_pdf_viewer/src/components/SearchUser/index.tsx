import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Icon,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from '@vulh/dsys';
import { useEffect, useState } from 'react';

import { useDebouncedValue } from '~/hooks/useDebouncedValue';
import { useTranslation } from '~/hooks/useTranslation';
import { UserSummary } from '~/services/types';
import { userService } from '~/services/userService';
import { getAvatarUrl, orFallback } from '~/utils/user';

import { SEARCH_DEBOUNCE_MS } from './constants';
import { SearchUserProps } from './types';

export function SearchUser({ fileId, sharedUsers, onSelect }: SearchUserProps) {
  const { t } = useTranslation();
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState<UserSummary[]>([]);
  const debouncedTerm = useDebouncedValue(searchTerm.trim(), SEARCH_DEBOUNCE_MS);

  useEffect(() => {
    if (!debouncedTerm || !fileId) {
      setResults([]);
      return undefined;
    }

    let cancelled = false;
    userService
      .searchUsers(fileId, debouncedTerm)
      .then((users) => {
        if (!cancelled) setResults(users);
      })
      .catch((error: unknown) => console.error('Search user error:', error));

    return () => {
      cancelled = true;
    };
  }, [debouncedTerm, fileId]);

  const visibleResults = results.filter((user) => !sharedUsers.some((shared) => shared.userId === user._id));

  const handleSelect = (user: UserSummary) => {
    onSelect(user);
    setSearchTerm('');
    setResults([]);
  };

  return (
    <div className="relative w-full">
      <InputGroup>
        <InputGroupInput
          value={searchTerm}
          placeholder={t('placeholder.searchUser')}
          aria-label={t('placeholder.searchUser')}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <InputGroupAddon>
          <Icon icon={faMagnifyingGlass} />
        </InputGroupAddon>
      </InputGroup>

      {searchTerm && visibleResults.length > 0 && (
        <ItemGroup className="absolute top-full left-0 z-20 mt-1 max-h-[220px] w-full overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
          {visibleResults.map((user) => (
            <Item key={user._id} size="sm" className="flex-nowrap px-2 py-1.5 hover:bg-accent" asChild>
              <button type="button" className="w-full text-left" onClick={() => handleSelect(user)}>
                <ItemMedia>
                  <Avatar className="size-7">
                    <AvatarImage src={getAvatarUrl(user.avatar)} alt="" />
                    <AvatarFallback />
                  </Avatar>
                </ItemMedia>
                <ItemContent className="min-w-0 gap-0">
                  <ItemTitle className="block w-full truncate">
                    {orFallback(user.fullName, t('common.noName'))}
                  </ItemTitle>
                  <ItemDescription className="truncate text-xs">{user.gmail}</ItemDescription>
                </ItemContent>
              </button>
            </Item>
          ))}
        </ItemGroup>
      )}
    </div>
  );
}
