import { faRotateLeft, faRotateRight } from '@fortawesome/free-solid-svg-icons';
import {
  Button,
  Card,
  cn,
  Icon,
  Kbd,
  KbdGroup,
  Separator,
  ToggleGroup,
  ToggleGroupItem,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@vulh/dsys';
import { Fragment, useEffect, useRef, useState } from 'react';

import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useTranslation } from '~/hooks/useTranslation';
import type { ToolId } from '~/lib/pdf-engine';
import { modifierKeyLabel } from '~/utils/keyboard';

import { HISTORY_BUTTONS, NO_PANEL, RAIL_GROUPS, RAIL_ITEMS } from './constants';
import { DrawPanel, HighlightPanel, ShapePanel, SignPanel, StampPanel, TextPanel } from './ToolPanels';
import { useHistoryState } from '../hooks/useHistoryState';
import { railItemOf as itemOf } from '../toolRail';
import { RailItem, ToolRailProps } from './types';

/**
 * The tool rail (spec 11.2): a vertical card at the top left on tablets and up, a strip above the zoom bar on phones.
 * Choosing a tool opens its options panel; clicking the active tool again toggles it. The tool stays on until Esc,
 * Select or another tool.
 */
export function ToolRail({
  engine,
  signatures,
  authorName,
  suppressed,
  onPanelOpen,
  onAddSignature,
  onRemoveSignature,
}: ToolRailProps) {
  const { t } = useTranslation();
  const { sm } = useBreakpoint();
  const [tool, setTool] = useState<ToolId>(engine.getTool());
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTop, setPanelTop] = useState(0);
  const railRef = useRef<HTMLDivElement>(null);
  const active = itemOf(tool);
  const history = useHistoryState(engine);

  // The tool also changes from the keyboard, from Esc and after placing a picture: the rail follows it, and a tool
  // chosen by key opens its panel as a click would.
  const openPanelFor = (item: RailItem) => {
    const button = railRef.current?.querySelector<HTMLElement>(`[data-rail-item="${item}"]`);
    setPanelTop(button?.offsetTop ?? 0);
    setPanelOpen(!NO_PANEL.has(item));
    if (!NO_PANEL.has(item)) onPanelOpen();
  };

  const openPanelRef = useRef(openPanelFor);
  openPanelRef.current = openPanelFor;
  const lastItem = useRef(active);

  useEffect(
    () =>
      engine.on('tool', (next) => {
        setTool(next);
        const item = itemOf(next);
        if (item === lastItem.current) return;
        lastItem.current = item;
        openPanelRef.current(item);
      }),
    [engine],
  );

  const handleClick = (item: RailItem) => {
    if (item === active && item !== 'select') {
      if (panelOpen) setPanelOpen(false);
      else openPanelFor(item);
      return;
    }
    const target = RAIL_ITEMS.find((entry) => entry.id === item);
    if (target) engine.setTool(target.tool);
  };

  const showPanel = panelOpen && !suppressed && !NO_PANEL.has(active);
  let panel = null;
  if (active === 'highlight') panel = <HighlightPanel engine={engine} tool={tool} />;
  else if (active === 'draw') panel = <DrawPanel engine={engine} tool={tool} />;
  else if (active === 'shape') panel = <ShapePanel engine={engine} tool={tool} />;
  else if (active === 'text') panel = <TextPanel engine={engine} tool={tool} />;
  else if (active === 'sign')
    panel = <SignPanel engine={engine} signatures={signatures} onAdd={onAddSignature} onRemove={onRemoveSignature} />;
  else if (active === 'stamp') panel = <StampPanel engine={engine} tool={tool} authorName={authorName} />;

  return (
    <>
      <Card
        ref={railRef}
        className={cn(
          'absolute z-20 gap-0.5 p-1 shadow-lg',
          sm ? 'top-3 left-3' : 'inset-x-2 bottom-16 flex-row overflow-x-auto',
        )}
      >
        <ToggleGroup
          type="single"
          orientation={sm ? 'vertical' : 'horizontal'}
          aria-label={t('viewer.tools.label')}
          value={active}
          className={cn(sm ? 'flex-col' : 'flex-row')}
        >
          {RAIL_GROUPS.map((group, index) => (
            <Fragment key={group[0].id}>
              {index > 0 && <Separator orientation={sm ? 'horizontal' : 'vertical'} className="my-0.5" />}
              {group.map((item) => (
                <Tooltip key={item.id}>
                  <TooltipTrigger asChild>
                    <ToggleGroupItem
                      value={item.id}
                      data-rail-item={item.id}
                      aria-label={t(item.labelKey)}
                      className={cn(
                        sm ? 'size-9' : 'size-10',
                        'flex-none rounded-md first:rounded-md last:rounded-md',
                        // The tooltip trigger takes over data-state, so the pressed look follows aria-checked.
                        'aria-checked:bg-accent aria-checked:text-accent-foreground',
                      )}
                      // Radix ignores a click on the pressed item; the rail needs it to toggle the panel.
                      onClick={() => handleClick(item.id)}
                    >
                      <Icon icon={item.icon} />
                    </ToggleGroupItem>
                  </TooltipTrigger>
                  <TooltipContent side={sm ? 'right' : 'top'} className="flex items-center gap-2">
                    {t(item.labelKey)}
                    <Kbd>{item.key}</Kbd>
                  </TooltipContent>
                </Tooltip>
              ))}
            </Fragment>
          ))}
        </ToggleGroup>
        {/* Undo and redo (plan 4.1): the same steps as Ctrl Z / Ctrl Y, the user's own actions only. */}
        <Separator orientation={sm ? 'horizontal' : 'vertical'} className="my-0.5" />
        <div className={cn('flex gap-0.5', sm ? 'flex-col' : 'flex-row')}>
          {HISTORY_BUTTONS.map((item) => (
            <Tooltip key={item.id}>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size={sm ? 'icon' : 'icon-lg'}
                  aria-label={t(item.labelKey)}
                  disabled={item.id === 'undo' ? !history.canUndo : !history.canRedo}
                  onClick={item.id === 'undo' ? history.undo : history.redo}
                  className="flex-none"
                >
                  <Icon icon={item.id === 'undo' ? faRotateLeft : faRotateRight} />
                </Button>
              </TooltipTrigger>
              <TooltipContent side={sm ? 'right' : 'top'} className="flex items-center gap-2">
                {t(item.labelKey)}
                <KbdGroup>
                  <Kbd>{modifierKeyLabel()}</Kbd>
                  <Kbd>{item.key}</Kbd>
                </KbdGroup>
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
      </Card>

      {showPanel && panel && (
        <Card
          role="region"
          aria-label={t(RAIL_ITEMS.find((item) => item.id === active)?.labelKey ?? '')}
          className={cn(
            'absolute z-20 max-h-[calc(100%-1.5rem)] gap-2 overflow-y-auto p-3 shadow-xl',
            sm ? 'left-[calc(0.75rem+2.75rem+8px)] w-[280px]' : 'inset-x-2 bottom-[7.5rem] max-h-[45vh]',
          )}
          style={sm ? { top: `calc(0.75rem + ${panelTop}px)` } : undefined}
        >
          {panel}
        </Card>
      )}
    </>
  );
}
