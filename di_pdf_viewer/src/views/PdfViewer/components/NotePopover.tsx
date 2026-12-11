import { faEllipsis, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import {
  Avatar,
  AvatarFallback,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Icon,
  Popover,
  PopoverAnchor,
  PopoverContent,
  Text,
} from '@vulh/dsys';
import { useCallback, useEffect, useRef, useState } from 'react';

import { ColorSwatches } from '~/components/AnnotationControls';
import { useTranslation } from '~/hooks/useTranslation';
import { notificationService } from '~/services/notificationService';
import type { FilePerson } from '~/services/types';
import { OPAQUE_COLORS } from '~/utils/annotationColor';

import { MentionTextarea } from './MentionTextarea';
import { NotePopoverProps } from './types';

/**
 * A sticky note's text (spec 11.6), anchored to its icon: editable for editors, read-only for viewers. Cancel on a
 * note that was never given text deletes it. Editors can @mention people who can open the file.
 */
export function NotePopover({ engine, note, readOnly, authorName, pdfId, onClose }: NotePopoverProps) {
  const { t } = useTranslation();
  const [text, setText] = useState(note.contents ?? '');
  const [color, setColor] = useState(note.style.color ?? null);
  const [rect, setRect] = useState<DOMRect | null>(() => engine.rectOf(note.id));
  const [people, setPeople] = useState<FilePerson[]>([]);
  // While the @mention list is open, Esc closes the list, not the note.
  const pickerOpen = useRef(false);
  const setPickerOpen = useCallback((open: boolean) => {
    pickerOpen.current = open;
  }, []);
  const isNew = !note.contents;

  // People for the @mention picker; without them the box is a plain text box.
  useEffect(() => {
    if (readOnly || !pdfId) return undefined;
    let live = true;
    notificationService
      .filePeople(pdfId)
      .then((found) => live && setPeople(found))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [readOnly, pdfId]);
  const author = note.author || authorName;

  const measure = useCallback(() => setRect(engine.rectOf(note.id)), [engine, note.id]);
  useEffect(() => {
    measure();
    return engine.on('viewport', measure);
  }, [engine, measure]);

  const cancel = () => {
    if (!readOnly && isNew) void engine.remove([note.id]);
    onClose();
  };
  const save = () => {
    void engine.update(note.id, { contents: text.trim(), ...(color ? { color } : {}) });
    onClose();
  };
  const remove = () => {
    void engine.remove([note.id]);
    onClose();
  };

  if (!rect) return null;

  return (
    <Popover open modal={false} onOpenChange={(open) => !open && cancel()}>
      <PopoverAnchor asChild>
        <div
          aria-hidden
          className="pointer-events-none fixed"
          style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
        />
      </PopoverAnchor>
      <PopoverContent
        side="right"
        align="start"
        sideOffset={8}
        collisionPadding={8}
        aria-label={t('annotation.note.label')}
        className="flex w-[300px] flex-col gap-3 p-3"
        onEscapeKeyDown={(event) => {
          if (pickerOpen.current) event.preventDefault();
        }}
        onKeyDown={(event) => {
          // Keys typed here are the note's, not the document's shortcuts.
          event.stopPropagation();
          if (event.key === 'Escape' && !pickerOpen.current) cancel();
        }}
      >
        <div className="flex items-center gap-2">
          <Avatar className="size-6">
            <AvatarFallback className="text-xs">{author.charAt(0).toUpperCase() || '?'}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <Text size="sm" className="truncate font-medium">
              {author}
            </Text>
            <Text size="xs" className="text-muted-foreground">
              {isNew
                ? t('annotation.note.meta', { page: note.page })
                : t('annotation.note.pageMeta', { page: note.page })}
            </Text>
          </div>
          {!readOnly && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={t('annotation.note.more')}>
                  <Icon icon={faEllipsis} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem variant="destructive" onSelect={remove}>
                  <Icon icon={faTrashCan} />
                  {t('common.delete')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {readOnly ? (
          <Text size="sm" className="break-words whitespace-pre-wrap">
            {note.contents}
          </Text>
        ) : (
          <>
            <MentionTextarea
              label={t('annotation.note.label')}
              placeholder={t(people.length ? 'annotation.note.placeholderMention' : 'annotation.note.placeholder')}
              value={text}
              onChange={setText}
              people={people}
              onPickerOpenChange={setPickerOpen}
            />
            <ColorSwatches
              label={t('annotation.colour')}
              colors={OPAQUE_COLORS}
              selected={color}
              onSelect={(next) => next && setColor(next)}
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={cancel}>
                {t('common.cancel')}
              </Button>
              <Button size="sm" disabled={!text.trim()} onClick={save}>
                {t('annotation.note.save')}
              </Button>
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
