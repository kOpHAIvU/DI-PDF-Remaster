import { Avatar, AvatarFallback, AvatarImage, Button, Input, Text } from '@vulh/dsys';
import { useEffect, useState } from 'react';

import { useDebouncedValue } from '~/hooks/useDebouncedValue';
import { useTranslation } from '~/hooks/useTranslation';
import { SharedUser, UserSummary } from '~/services/types';
import { userService } from '~/services/userService';
import { getAvatarUrl, orFallback } from '~/utils/user';

const SEARCH_DEBOUNCE_MS = 500;

interface SearchUserProps {
  fileId?: string;
  sharedUsers: SharedUser[];
  onSelect: (user: UserSummary) => void;
}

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
      <Input
        value={searchTerm}
        placeholder={t('placeholder.searchUser')}
        aria-label={t('placeholder.searchUser')}
        onChange={(e) => setSearchTerm(e.target.value)}
      />

      {searchTerm && visibleResults.length > 0 && (
        <div className="absolute top-full left-0 z-20 mt-1 flex max-h-[220px] w-full flex-col overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
          {visibleResults.map((user) => (
            <Button
              key={user._id}
              variant="ghost"
              className="h-auto justify-start gap-3 px-2 py-1.5 text-left"
              onClick={() => handleSelect(user)}
            >
              <Avatar className="size-7">
                <AvatarImage src={getAvatarUrl(user.avatar)} alt="" />
                <AvatarFallback />
              </Avatar>
              <span className="flex min-w-0 flex-col">
                <Text weight="medium" className="truncate" asChild>
                  <span>{orFallback(user.fullName, t('common.noName'))}</span>
                </Text>
                <Text variant="muted" size="xs" className="truncate" asChild>
                  <span>{user.gmail}</span>
                </Text>
              </span>
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
