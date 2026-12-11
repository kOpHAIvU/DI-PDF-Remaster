import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  Icon,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Kbd,
  Popover,
  PopoverAnchor,
  PopoverContent,
} from '@vulh/dsys';
import { useEffect, useState } from 'react';

import { useOptionalLibrary } from '~/contexts/LibraryContext';
import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useTranslation } from '~/hooks/useTranslation';
import { hasModifierKey, isTypingTarget, modifierKeyLabel } from '~/utils/keyboard';

import { SearchPalette } from './SearchPalette';

/**
 * The header search box. `Ctrl K` / `⌘ K` opens it from anywhere on the Dashboard pages, except while typing in a
 * field or with a dialog open. Below `md` it is an icon button that opens the palette full screen.
 */
export function GlobalSearch() {
  const { t } = useTranslation();
  const { md } = useBreakpoint();
  const library = useOptionalLibrary();
  // Open state lives in the library, so other parts of the page (the first-visit checklist) can open the palette.
  const [localOpen, setLocalOpen] = useState(false);
  const open = library?.searchOpen ?? localOpen;
  const setOpen = library?.setSearchOpen ?? setLocalOpen;
  // On the results page the box shows the query, so the page needs no second search field on wide screens.
  const searchQuery = library?.searchQuery ?? '';

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !hasModifierKey(event)) return;
      if (isTypingTarget(event.target) || document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      event.preventDefault();
      setOpen(true);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setOpen]);

  if (!md) {
    return (
      <>
        <Button variant="ghost" size="icon-sm" aria-label={t('search.open')} onClick={() => setOpen(true)}>
          <Icon icon={faMagnifyingGlass} />
        </Button>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent closeLabel={t('common.close')} className="h-svh max-w-none rounded-none p-0 sm:max-w-none">
            <DialogTitle className="sr-only">{t('search.open')}</DialogTitle>
            {open && <SearchPalette initialQuery={searchQuery} onClose={() => setOpen(false)} />}
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <InputGroup className="h-10 max-w-xl flex-1 cursor-text" onClick={() => setOpen(true)}>
          <InputGroupAddon>
            <Icon icon={faMagnifyingGlass} />
          </InputGroupAddon>
          <InputGroupInput
            readOnly
            value={searchQuery}
            placeholder={t('search.placeholder')}
            aria-label={t('search.open')}
            aria-haspopup="dialog"
            aria-expanded={open}
            onFocus={() => setOpen(true)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === 'ArrowDown') setOpen(true);
            }}
          />
          <InputGroupAddon align="inline-end">
            <Kbd>{modifierKeyLabel()} K</Kbd>
          </InputGroupAddon>
        </InputGroup>
      </PopoverAnchor>
      <PopoverContent
        align="start"
        sideOffset={-40}
        className="w-(--radix-popover-trigger-width) max-w-[640px] min-w-[420px] p-0"
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        {open && <SearchPalette initialQuery={searchQuery} onClose={() => setOpen(false)} />}
      </PopoverContent>
    </Popover>
  );
}
