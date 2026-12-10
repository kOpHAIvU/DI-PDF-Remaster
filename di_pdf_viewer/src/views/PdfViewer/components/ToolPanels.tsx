import { faPlus, faTrashCan, faUpload } from '@fortawesome/free-solid-svg-icons';
import { Button, Icon, Label, Switch, Text, toast } from '@vulh/dsys';
import { useId, useMemo, useRef, useState } from 'react';

import { SectionLabel, SegmentedToggle } from '~/components/AnnotationControls';
import { StyleForm, STYLE_VARIANT_BY_TOOL } from '~/components/AnnotationStyle';
import {
  DATE_STAMP,
  DATE_STAMP_SEPARATOR,
  IMAGE_STAMP_WIDTH_PT,
  MARK_PRESETS,
  MARK_WIDTH_PT,
  SIGNATURE_WIDTH_PT,
  STAMP_PRESETS,
  STAMP_WIDTH_PT,
} from '~/constants/annotationImages';
import { useTranslation } from '~/hooks/useTranslation';
import type { ToolId } from '~/lib/pdf-engine';
import {
  canvasToPlacedImage,
  dataUrlToPlacedImage,
  fileToDataUrl,
  formatStampDate,
  isAcceptedImage,
  renderStampCanvas,
} from '~/utils/annotationImage';

import { DRAW_TOOLS, MARKUP_TOOLS, SHAPE_TOOLS } from './constants';
import { SignPanelProps, StampPanelProps, ToolPanelProps } from './types';
import { useToolStyle } from '../hooks/useToolStyle';

/** The style form for the active tool, under an optional picker of the tools in its group. */
function StylePanel({
  engine,
  tool,
  label,
  options,
  hint,
}: ToolPanelProps & {
  label?: string;
  options?: readonly { tool: ToolId; icon: typeof faPlus; labelKey: string; iconClass?: string }[];
  hint?: string;
}) {
  const { t } = useTranslation();
  const [style, change] = useToolStyle(engine, tool);
  const variant = STYLE_VARIANT_BY_TOOL[tool];

  return (
    <>
      {label && options && (
        <>
          <SectionLabel>{label}</SectionLabel>
          <SegmentedToggle
            label={label}
            value={tool}
            onChange={(next) => engine.setTool(next)}
            options={options.map((item) => ({
              value: item.tool,
              ariaLabel: t(item.labelKey),
              icon: item.icon,
              iconClassName: item.iconClass,
            }))}
          />
        </>
      )}
      {variant && <StyleForm key={tool} variant={variant} style={style} onChange={change} />}
      {hint && (
        <Text size="xs" className="text-muted-foreground">
          {hint}
        </Text>
      )}
    </>
  );
}

export function HighlightPanel(props: ToolPanelProps) {
  const { t } = useTranslation();
  return (
    <StylePanel {...props} label={t('annotation.markup')} options={MARKUP_TOOLS} hint={t('annotation.markupHint')} />
  );
}

export function DrawPanel(props: ToolPanelProps) {
  const { t } = useTranslation();
  // The eraser removes whole strokes, so it has nothing to set.
  return (
    <StylePanel
      {...props}
      label={t('annotation.draw')}
      options={DRAW_TOOLS}
      hint={props.tool === 'eraser' ? t('viewer.tools.hintErase') : undefined}
    />
  );
}

export function ShapePanel(props: ToolPanelProps) {
  const { t } = useTranslation();
  return <StylePanel {...props} label={t('annotation.shape')} options={SHAPE_TOOLS} />;
}

export function TextPanel(props: ToolPanelProps) {
  return <StylePanel {...props} />;
}

/** Saved signatures and "Add signature" (spec 11.7). Clicking one arms placement. */
export function SignPanel({ engine, signatures, onAdd, onRemove }: SignPanelProps) {
  const { t } = useTranslation();

  const arm = async (dataUrl: string) => {
    engine.armImage('signature', await dataUrlToPlacedImage(dataUrl, 'Signature', SIGNATURE_WIDTH_PT));
  };

  return (
    <>
      <SectionLabel>{t('annotation.sign.saved')}</SectionLabel>
      {signatures.length === 0 && (
        <Text size="xs" className="text-muted-foreground">
          {t('annotation.sign.none')}
        </Text>
      )}
      {signatures.map((dataUrl, index) => (
        <div key={dataUrl} className="flex items-center gap-1">
          <button
            type="button"
            aria-label={t('annotation.sign.use', { n: index + 1 })}
            onClick={() => void arm(dataUrl)}
            className="flex h-14 flex-1 items-center justify-center rounded-md border bg-white p-1 hover:border-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL, nothing to optimise */}
            <img src={dataUrl} alt="" className="max-h-full max-w-full object-contain" />
          </button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('annotation.sign.delete', { n: index + 1 })}
            onClick={() => onRemove(index)}
          >
            <Icon icon={faTrashCan} />
          </Button>
        </div>
      ))}
      <Button variant="outline" size="sm" onClick={onAdd}>
        <Icon icon={faPlus} />
        {t('annotation.sign.add')}
      </Button>
      <Text size="xs" className="text-muted-foreground">
        {t('annotation.sign.savedHint')}
      </Text>
    </>
  );
}

/**
 * Preset stamps, the check and cross marks, the date stamp and an uploaded image (spec 11.8, plan 4.2). Choosing one
 * arms placement. "Add date" writes today's date after a preset's word.
 */
export function StampPanel({ engine, authorName }: StampPanelProps) {
  const { t } = useTranslation();
  const fileInput = useRef<HTMLInputElement>(null);
  const dateSwitchId = useId();
  const [withDate, setWithDate] = useState(false);
  // Read once per panel: a panel left open past midnight keeps the date it showed.
  const today = useMemo(() => formatStampDate(new Date()), []);
  const presetText = (text: string) => (withDate ? `${text}${DATE_STAMP_SEPARATOR}${today}` : text);
  const previews = useMemo(
    () =>
      STAMP_PRESETS.map((preset) =>
        renderStampCanvas(
          withDate ? `${preset.text}${DATE_STAMP_SEPARATOR}${today}` : preset.text,
          preset.color,
          true,
        ).toDataURL(),
      ),
    [withDate, today],
  );
  const datePreview = useMemo(
    () => renderStampCanvas(today, DATE_STAMP.color, true, authorName || undefined).toDataURL(),
    [today, authorName],
  );

  const armPreset = async (index: number) => {
    const preset = STAMP_PRESETS[index];
    const text = presetText(preset.text);
    const canvas = renderStampCanvas(text, preset.color, true);
    engine.armImage('stamp', await canvasToPlacedImage(canvas, text, STAMP_WIDTH_PT));
  };
  const armDate = async () => {
    const canvas = renderStampCanvas(today, DATE_STAMP.color, true, authorName || undefined);
    engine.armImage('stamp', await canvasToPlacedImage(canvas, `${DATE_STAMP.text} ${today}`, STAMP_WIDTH_PT));
  };
  const armMark = async (index: number) => {
    const mark = MARK_PRESETS[index];
    const canvas = renderStampCanvas(mark.glyph, mark.color, false);
    engine.armImage('stamp', await canvasToPlacedImage(canvas, mark.id, MARK_WIDTH_PT));
  };
  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!isAcceptedImage(file)) {
      toast.error(t('annotation.imageTooLarge'));
      return;
    }
    const dataUrl = await fileToDataUrl(file);
    engine.armImage('imageStamp', await dataUrlToPlacedImage(dataUrl, 'Image', IMAGE_STAMP_WIDTH_PT));
  };

  return (
    <>
      <SectionLabel>{t('annotation.stamp.title')}</SectionLabel>
      <div className="grid grid-cols-2 gap-1.5">
        {STAMP_PRESETS.map((preset, index) => (
          <button
            key={preset.id}
            type="button"
            aria-label={t(`annotation.stamp.presets.${preset.id}`)}
            onClick={() => void armPreset(index)}
            className="flex h-10 items-center justify-center rounded-md border bg-white px-1 hover:border-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a canvas data URL */}
            <img src={previews[index]} alt="" className="max-h-7 max-w-full object-contain" />
          </button>
        ))}
        <button
          type="button"
          aria-label={t('annotation.stamp.dateStamp', { date: today })}
          onClick={() => void armDate()}
          className="flex h-10 items-center justify-center rounded-md border bg-white px-1 hover:border-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- a canvas data URL */}
          <img src={datePreview} alt="" className="max-h-8 max-w-full object-contain" />
        </button>
        <div className="flex h-10 gap-1" role="group" aria-label={t('annotation.stamp.checkCross')}>
          {MARK_PRESETS.map((mark, index) => (
            <button
              key={mark.id}
              type="button"
              aria-label={t(mark.labelKey)}
              onClick={() => void armMark(index)}
              style={{ color: mark.color }}
              className="flex flex-1 items-center justify-center rounded-md border bg-white text-lg font-bold hover:border-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {mark.glyph}
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={dateSwitchId} className="text-sm font-normal">
          {t('annotation.stamp.addDate')}
        </Label>
        <Switch id={dateSwitchId} checked={withDate} onCheckedChange={setWithDate} />
      </div>
      <SectionLabel>{t('annotation.stamp.image')}</SectionLabel>
      <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
        <Icon icon={faUpload} />
        {t('annotation.stamp.upload')}
      </Button>
      <input
        ref={fileInput}
        type="file"
        accept="image/png,image/jpeg"
        className="hidden"
        onChange={(event) => {
          void handleFile(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      <Text size="xs" className="text-muted-foreground">
        {t('annotation.stamp.imageHint')}
      </Text>
    </>
  );
}
