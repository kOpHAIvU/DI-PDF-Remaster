import { useTranslation } from '~/hooks/useTranslation';
import { FONT_FAMILIES, MAX_FONT_SIZE } from '~/utils/annotationColor';

const SELECT_CLASS =
  'h-9 rounded-md border border-input bg-background px-2 py-1 text-[1.2rem] shadow-sm focus:outline-none focus:ring-1 focus:ring-ring';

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
    <div className="my-2.5 flex gap-2">
      <select
        aria-label={t('annotation.fontFamily')}
        className={`${SELECT_CLASS} flex-1`}
        value={fontFamily}
        onChange={(e) => onFontFamilyChange(e.target.value)}
      >
        <optgroup label={t('annotation.fontFamily')}>
          {FONT_FAMILIES.map((font) => (
            <option key={font} value={font}>
              {font}
            </option>
          ))}
        </optgroup>
      </select>

      <select
        aria-label={t('annotation.size')}
        className={`${SELECT_CLASS} w-20`}
        value={fontSize}
        onChange={(e) => onFontSizeChange(e.target.value)}
      >
        <optgroup label={t('annotation.size')}>
          {FONT_SIZES.map((size) => (
            <option key={size} value={size}>
              {size.replace('pt', ' pt')}
            </option>
          ))}
        </optgroup>
      </select>
    </div>
  );
}
