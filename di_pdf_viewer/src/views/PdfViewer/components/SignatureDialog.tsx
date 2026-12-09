import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  RadioGroup,
  RadioGroupItem,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Text,
  toast,
} from '@vulh/dsys';
import { useRef, useState } from 'react';

import { ColorSwatches } from '~/components/AnnotationControls';
import { SIGNATURE_FONTS, SIGNATURE_INK_SWATCHES, SIGNATURE_INKS } from '~/constants/annotationImages';
import { useTranslation } from '~/hooks/useTranslation';
import { fileToDataUrl, isAcceptedImage, renderTypedSignature, trimCanvas } from '~/utils/annotationImage';

import { SignaturePad } from './SignaturePad';
import { SignatureDialogProps, SignatureTab } from './types';

/**
 * "Add signature" (spec 11.7): draw, type or upload a signature. It is placed as a picture, not a certified digital
 * signature, and the dialog says so.
 */
export function SignatureDialog({ open, onOpenChange, onPlace }: SignatureDialogProps) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<SignatureTab>('draw');
  const [ink, setInk] = useState(SIGNATURE_INKS[0]);
  const [drawn, setDrawn] = useState(false);
  const [name, setName] = useState('');
  const [font, setFont] = useState(SIGNATURE_FONTS[0]);
  const [upload, setUpload] = useState<string | null>(null);
  const [save, setSave] = useState(true);
  const padRef = useRef<HTMLCanvasElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const clearPad = () => {
    const canvas = padRef.current;
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    setDrawn(false);
  };

  const ready = (tab === 'draw' && drawn) || (tab === 'type' && !!name.trim()) || (tab === 'upload' && !!upload);

  const handlePlace = () => {
    let dataUrl: string | null = upload;
    if (tab === 'draw') dataUrl = padRef.current ? (trimCanvas(padRef.current)?.toDataURL('image/png') ?? null) : null;
    if (tab === 'type') dataUrl = renderTypedSignature(name.trim(), font, ink)?.toDataURL('image/png') ?? null;
    if (!dataUrl) return;
    onPlace(dataUrl, save);
    onOpenChange(false);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!isAcceptedImage(file)) {
      toast.error(t('annotation.imageTooLarge'));
      return;
    }
    setUpload(await fileToDataUrl(file));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[480px]" onKeyDown={(event) => event.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>{t('signature.title')}</DialogTitle>
          <DialogDescription>{t('signature.description')}</DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={(value) => setTab(value as SignatureTab)}>
          <TabsList className="w-full">
            <TabsTrigger value="draw">{t('signature.tabs.draw')}</TabsTrigger>
            <TabsTrigger value="type">{t('signature.tabs.type')}</TabsTrigger>
            <TabsTrigger value="upload">{t('signature.tabs.upload')}</TabsTrigger>
          </TabsList>

          <TabsContent value="draw" forceMount className="flex flex-col gap-2 data-[state=inactive]:hidden">
            <SignaturePad canvasRef={padRef} ink={ink} onDrawn={setDrawn} />
            <div className="flex items-center justify-between gap-2">
              <ColorSwatches
                label={t('signature.ink')}
                colors={SIGNATURE_INK_SWATCHES}
                selected={ink}
                onSelect={(next) => next && setInk(next)}
              />
              <Button variant="ghost" size="sm" onClick={clearPad} disabled={!drawn}>
                {t('signature.clear')}
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="type" className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="signature-name">{t('signature.name')}</Label>
              <Input
                id="signature-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={60}
              />
            </div>
            <RadioGroup value={font} onValueChange={setFont} aria-label={t('signature.font')} className="gap-1.5">
              {SIGNATURE_FONTS.map((family, index) => (
                <Label
                  key={family}
                  htmlFor={`signature-font-${index}`}
                  className="flex h-12 cursor-pointer items-center gap-3 rounded-md border bg-white px-3 text-black has-[[data-state=checked]]:border-primary"
                >
                  <RadioGroupItem id={`signature-font-${index}`} value={family} />
                  <span className="truncate text-2xl font-normal" style={{ fontFamily: family, color: ink }}>
                    {name.trim() || t('signature.name')}
                  </span>
                </Label>
              ))}
            </RadioGroup>
          </TabsContent>

          <TabsContent value="upload" className="flex flex-col gap-2">
            <div className="flex h-40 items-center justify-center rounded-md border border-dashed bg-white p-2">
              {upload ? (
                // eslint-disable-next-line @next/next/no-img-element -- a local data URL
                <img src={upload} alt="" className="max-h-full max-w-full object-contain" />
              ) : (
                <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
                  {t('signature.choose')}
                </Button>
              )}
            </div>
            {upload && (
              <Button variant="ghost" size="sm" className="self-start" onClick={() => fileInput.current?.click()}>
                {t('signature.choose')}
              </Button>
            )}
            <Text size="xs" className="text-muted-foreground">
              {t('signature.uploadHint')}
            </Text>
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
          </TabsContent>
        </Tabs>

        <div className="flex items-center gap-2">
          <Checkbox id="signature-save" checked={save} onCheckedChange={(value) => setSave(value === true)} />
          <Label htmlFor="signature-save">{t('signature.saveForNext')}</Label>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button disabled={!ready} onClick={handlePlace}>
            {t('signature.place')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
