import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';
import { FONT_FAMILIES, MAX_FONT_SIZE } from '~/utils/annotationColor';

const FONT_SIZES = Array.from({ length: MAX_FONT_SIZE + 1 }, (_, size) => `${size}pt`);

interface FontSelectsProps {
  fontFamily: string;
  fontSize: string;
  onFontFamilyChange: (fontFamily: string) => void;
  onFontSizeChange: (fontSize: string) => void;
}

export function FontSelects({ fontFamily, fontSize, onFontFamilyChange, onFontSizeChange }: FontSelectsProps) {
  const { t } = useTranslation();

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
              <SelectItem key={font} value={font}>
                {font}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <Select value={fontSize} onValueChange={onFontSizeChange}>
        <SelectTrigger size="sm" className="w-24" aria-label={t('annotation.size')}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-64">
          <SelectGroup>
            <SelectLabel>{t('annotation.size')}</SelectLabel>
            {FONT_SIZES.map((size) => (
              <SelectItem key={size} value={size}>
                {size.replace('pt', ' pt')}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}
