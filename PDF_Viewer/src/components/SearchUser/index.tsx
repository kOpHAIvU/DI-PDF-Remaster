import { useEffect, useState } from 'react';

import { Input } from '~/components/ui/input';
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
        className="mb-2.5 h-10 text-[1.4rem]"
        onChange={(e) => setSearchTerm(e.target.value)}
      />

      {searchTerm && visibleResults.length > 0 && (
        <ul className="absolute left-0 top-full z-20 max-h-[200px] w-full overflow-y-auto rounded-md border border-border bg-popover p-1 shadow-md">
          {visibleResults.map((user) => (
            <li key={user._id}>
              <button
                type="button"
                className="flex w-full cursor-pointer items-center gap-3 rounded-md p-2 text-left transition-colors hover:bg-accent"
                onClick={() => handleSelect(user)}
              >
                <img src={getAvatarUrl(user.avatar)} alt="avatar" className="h-9 w-9 rounded-full object-cover" />
                <span className="flex flex-col">
                  <strong className="text-[1.4rem] font-medium text-foreground">
                    {orFallback(user.fullName, t('common.noName'))}
                  </strong>
                  <span className="text-[1.2rem] text-muted-foreground">{user.gmail}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
