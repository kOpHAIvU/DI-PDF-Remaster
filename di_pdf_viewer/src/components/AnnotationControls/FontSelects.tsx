import {
  Input,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@vulh/dsys';
import { useEffect, useState } from 'react';

import { useTranslation } from '~/hooks/useTranslation';
import { FONT_FAMILIES, FONT_SIZE_PRESETS, MAX_FONT_SIZE } from '~/utils/annotationColor';

import { FontSelectsProps } from './types';

/** Font family menu, and a size field with presets: type any size, or pick one (spec 10). */
export function FontSelects({ fontFamily, fontSize, onFontFamilyChange, onFontSizeChange }: FontSelectsProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(String(fontSize));

  useEffect(() => setDraft(String(fontSize)), [fontSize]);

  const commit = () => {
    const size = Math.round(Number(draft));
    if (Number.isFinite(size) && size >= 1 && size <= MAX_FONT_SIZE) onFontSizeChange(size);
    else setDraft(String(fontSize));
  };

  return (
    <div className="flex gap-2">
      <Select value={fontFamily} onValueChange={onFontFamilyChange}>
        <SelectTrigger size="sm" className="flex-1" aria-label={t('annotation.fontFamily')}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectLabel>{t('annotation.fontFamily')}</SelectLabel>
            {FONT_FAMILIES.map((font) => (
              <SelectItem key={font.value} value={font.value}>
                {font.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <Input
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_FONT_SIZE}
        list="font-size-presets"
        aria-label={t('annotation.size')}
        className="h-8 w-20"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => event.key === 'Enter' && commit()}
      />
      <datalist id="font-size-presets">
        {FONT_SIZE_PRESETS.map((size) => (
          <option key={size} value={size} />
        ))}
      </datalist>
    </div>
  );
}
