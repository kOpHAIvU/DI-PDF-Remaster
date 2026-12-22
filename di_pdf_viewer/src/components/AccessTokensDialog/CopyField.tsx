import { faCopy } from '@fortawesome/free-solid-svg-icons';
import { Button, Field, FieldDescription, FieldLabel, Icon, Input, Textarea, toast } from '@vulh/dsys';
import { useRef } from 'react';

import { useTranslation } from '~/hooks/useTranslation';

import { CopyFieldProps } from './types';

/** A read-only value with a Copy button. If the clipboard is refused, the text is selected to copy by hand. */
export function CopyField({ id, label, value, copyLabel, multiline, hint, autoFocus }: CopyFieldProps) {
  const { t } = useTranslation();
  const fieldRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(t('accessTokens.copied'));
    } catch {
      fieldRef.current?.select();
      toast.error(t('accessTokens.copyFailed'));
    }
  };

  const shared = {
    id,
    ref: fieldRef,
    readOnly: true,
    value,
    spellCheck: false,
    className: 'font-mono text-xs',
    'aria-describedby': hint ? `${id}-hint` : undefined,
    onFocus: (event: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => event.currentTarget.select(),
  };

  return (
    <Field className="gap-2">
      <div className="flex items-center justify-between gap-2">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <Button type="button" size="sm" variant="outline" autoFocus={autoFocus} onClick={() => void copy()}>
          <Icon icon={faCopy} />
          {copyLabel}
        </Button>
      </div>
      {multiline ? <Textarea {...shared} rows={9} className="resize-none font-mono text-xs" /> : <Input {...shared} />}
      {hint && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
    </Field>
  );
}
