import { faClockRotateLeft, faFileLines, faFolder, faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
  Icon,
  Spinner,
  Text,
} from '@vulh/dsys';
import { useState } from 'react';

import { Highlighted } from '~/components/Highlighted';
import { SUGGEST_MIN_CHARS } from '~/constants/organize';
import { ROUTES } from '~/constants/routes';
import { useAuth } from '~/contexts/AuthContext';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';
import { plainHighlight } from '~/utils/highlight';
import { readRecentSearches, saveRecentSearch } from '~/utils/recentSearches';

import { SEARCH_ALL_VALUE } from './constants';
import { SearchPaletteProps } from './types';
import { useSuggestions } from './useSuggestions';

/** The search palette (design spec 6.2): name suggestions while typing, recent searches, and a full search. */
export function SearchPalette({ onClose, initialQuery }: SearchPaletteProps) {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const { navigate } = useAppNavigate();
  const [query, setQuery] = useState(initialQuery);
  const [active, setActive] = useState(SEARCH_ALL_VALUE);
  const suggestions = useSuggestions(query);
  const q = query.trim();
  const showRecent = q.length < SUGGEST_MIN_CHARS;
  const recent = showRecent ? readRecentSearches(profile?._id) : [];
  const count = suggestions.files.length + suggestions.folders.length;

  const go = (path: string) => {
    onClose();
    navigate(path);
  };
  const searchAll = (value: string) => {
    if (!value.trim()) return;
    saveRecentSearch(profile?._id, value);
    go(`${ROUTES.SEARCH}?q=${encodeURIComponent(value.trim())}`);
  };

  return (
    <Command shouldFilter={false} loop value={active} onValueChange={setActive} className="rounded-lg">
      <div className="relative">
        <CommandInput
          autoFocus
          value={query}
          onValueChange={(value) => {
            setQuery(value);
            setActive(SEARCH_ALL_VALUE);
          }}
          placeholder={t('search.placeholder')}
          aria-label={t('search.open')}
          onKeyDown={(event) => event.key === 'Escape' && onClose()}
        />
        {suggestions.isLoading && <Spinner label="" className="absolute top-1/2 right-3 -translate-y-1/2" />}
      </div>
      <CommandList className="max-h-[min(60vh,420px)]">
        {!showRecent && suggestions.files.length > 0 && (
          <CommandGroup heading={t('search.files')}>
            {suggestions.files.map((file) => (
              <CommandItem
                key={file.id}
                value={`file:${file.id}`}
                onSelect={() => go(ROUTES.FILE.detail(file.id))}
                aria-label={file.name}
              >
                <Icon icon={faFileLines} className="text-muted-foreground" />
                <Highlighted value={file.nameHighlight || file.name} className="min-w-0 flex-1 truncate" />
                <Text size="xs" variant="muted" className="max-w-[45%] shrink-0 truncate">
                  {file.folderPath.length
                    ? [t('nav.myFiles'), ...file.folderPath.map((folder) => folder.name)].join(' / ')
                    : file.ownerId === profile?._id
                      ? t('nav.myFiles')
                      : t('search.sharedBy', { name: file.ownerName })}
                </Text>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {!showRecent && suggestions.folders.length > 0 && (
          <CommandGroup heading={t('nav.folders')}>
            {suggestions.folders.map((folder) => (
              <CommandItem key={folder.id} value={`folder:${folder.id}`} onSelect={() => go(ROUTES.FOLDER(folder.id))}>
                <Icon icon={faFolder} className="text-primary" />
                <span className="min-w-0 flex-1 truncate">{folder.name}</span>
                <Text size="xs" variant="muted">
                  {t('folder.files', { count: folder.fileCount })}
                </Text>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {!showRecent && suggestions.hasError && (
          <Text size="sm" variant="muted" className="px-3 py-2">
            {t('search.suggestError')}
          </Text>
        )}
        {recent.length > 0 && (
          <CommandGroup heading={t('search.recent')}>
            {recent.map((item) => (
              <CommandItem key={item} value={`recent:${item}`} onSelect={() => searchAll(item)}>
                <Icon icon={faClockRotateLeft} className="text-muted-foreground" />
                <span className="truncate">{item}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {q && (
          <CommandGroup>
            <CommandItem value={SEARCH_ALL_VALUE} onSelect={() => searchAll(q)}>
              <Icon icon={faMagnifyingGlass} className="text-muted-foreground" />
              <span className="truncate">{t('search.inText', { q })}</span>
              <CommandShortcut>Enter</CommandShortcut>
            </CommandItem>
          </CommandGroup>
        )}
      </CommandList>
      <span role="status" className="sr-only">
        {!showRecent && !suggestions.isLoading ? t('search.suggestionCount', { count }) : ''}
      </span>
      {/* Plain names for assistive tech: highlights are visual only. */}
      <span className="sr-only">{suggestions.files.map((file) => plainHighlight(file.nameHighlight)).join(', ')}</span>
    </Command>
  );
}
