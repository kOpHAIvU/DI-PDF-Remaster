import { MAX_FONT_SIZE } from '~/utils/annotationColor';

export const FONT_SIZES = Array.from({ length: MAX_FONT_SIZE + 1 }, (_, size) => `${size}pt`);
