import { Avatar, AvatarFallback, AvatarImage, cn, Text, Textarea } from '@vulh/dsys';
import { useEffect, useId, useMemo, useRef, useState } from 'react';

import { useTranslation } from '~/hooks/useTranslation';
import { insertMention, matchPeople, mentionQueryAt } from '~/utils/mentions';
import { initialsOf } from '~/utils/notifications';
import { getAvatarUrl } from '~/utils/user';

import { MentionTextareaProps } from './types';

/**
 * The note's text box with an @mention picker: typing "@" and part of a name lists the people who can open the file;
 * ↑/↓ move, Enter or Tab picks ("@Full Name " is written), Esc closes the list. The server tells the people mentioned.
 */
export function MentionTextarea({
  value,
  onChange,
  people,
  label,
  placeholder,
  onPickerOpenChange,
}: MentionTextareaProps) {
  const { t } = useTranslation();
  const listId = useId();
  const ref = useRef<HTMLTextAreaElement>(null);
  const [caret, setCaret] = useState(value.length);
  const [active, setActive] = useState(0);
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);

  const mention = people.length ? mentionQueryAt(value, caret) : null;
  const matches = useMemo(() => (mention ? matchPeople(people, mention.query) : []), [mention, people]);
  const open = !!mention && matches.length > 0 && dismissedAt !== mention.start;
  const current = Math.min(active, Math.max(0, matches.length - 1));

  useEffect(() => onPickerOpenChange?.(open), [open, onPickerOpenChange]);

  const pick = (index: number) => {
    if (!mention) return;
    const next = insertMention(value, mention.start, caret, matches[index]);
    onChange(next.text);
    setCaret(next.caret);
    setActive(0);
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(next.caret, next.caret);
    });
  };

  return (
    <div className="relative">
      <Textarea
        ref={ref}
        aria-label={label}
        placeholder={placeholder}
        value={value}
        rows={4}
        autoFocus
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${current}` : undefined}
        onChange={(event) => {
          onChange(event.target.value);
          setCaret(event.target.selectionStart);
          setActive(0);
        }}
        onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
        onKeyDown={(event) => {
          if (!open) return;
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            setActive((current + step + matches.length) % matches.length);
          } else if (event.key === 'Enter' || event.key === 'Tab') {
            event.preventDefault();
            pick(current);
          } else if (event.key === 'Escape') {
            // Closes the list only, not the note.
            event.preventDefault();
            event.stopPropagation();
            setDismissedAt(mention.start);
          }
        }}
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={t('annotation.note.mentionList')}
          className="absolute inset-x-0 top-full z-10 mt-1 max-h-48 overflow-y-auto rounded-md border bg-popover p-1 shadow-md"
        >
          {matches.map((person, index) => (
            <li
              key={person.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === current}
              className={cn(
                'flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5',
                index === current && 'bg-accent text-accent-foreground',
              )}
              // Keeps focus in the text box.
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() => pick(index)}
            >
              <Avatar className="size-5">
                {person.avatar && <AvatarImage src={getAvatarUrl(person.avatar)} alt="" />}
                <AvatarFallback className="text-[10px]">{initialsOf(person.fullName)}</AvatarFallback>
              </Avatar>
              <Text size="sm" className="truncate">
                {person.fullName}
              </Text>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
