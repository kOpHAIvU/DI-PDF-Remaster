import {
  faClone,
  faCopy,
  faPaste,
  faTrashCan,
  faPalette,
  faAnglesDown,
  faAnglesUp,
  faDownload,
  faMagnifyingGlassMinus,
  faMagnifyingGlassPlus,
  faShapes,
  faTextHeight,
} from '@fortawesome/free-solid-svg-icons';
import { useMemo } from 'react';

import { useTranslation } from '~/hooks/useTranslation';
import type { ToolId } from '~/lib/pdf-engine';
import { modifierKeyLabel } from '~/utils/keyboard';

import { SHAPE_TOOLS } from '../components/constants';
import { MenuItem, MenuState } from '../types';
import { AnnotationActions } from './useAnnotationActions';

/** The rows of the annotation menu (7.2) or the page menu (7.3, 7.4) for what was right-clicked or long-pressed. */
export function useMenuItems(
  menu: MenuState | null,
  {
    canEdit,
    actions,
    onEditStyle,
    onTool,
    onZoomIn,
    onZoomOut,
    onDownload,
    hasTextSelection,
  }: {
    canEdit: boolean;
    actions: AnnotationActions;
    onEditStyle: (id: string) => void;
    onTool: (tool: ToolId) => void;
    onZoomIn: () => void;
    onZoomOut: () => void;
    onDownload: () => void;
    hasTextSelection: boolean;
  },
): MenuItem[] {
  const { t } = useTranslation();

  return useMemo(() => {
    if (!menu) return [];
    const mod = modifierKeyLabel();
    const { target } = menu;

    if (target.kind === 'annotation') {
      const { id } = target.annotation;
      return [
        { key: 'editStyle', label: t('viewer.menu.editStyle'), icon: faPalette, onSelect: () => onEditStyle(id) },
        {
          key: 'duplicate',
          label: t('viewer.menu.duplicate'),
          icon: faClone,
          shortcut: `${mod} D`,
          onSelect: () => actions.duplicate([id]),
        },
        {
          key: 'copy',
          label: t('viewer.menu.copy'),
          icon: faCopy,
          shortcut: `${mod} C`,
          onSelect: () => actions.copy([id]),
        },
        {
          key: 'front',
          label: t('viewer.menu.bringToFront'),
          icon: faAnglesUp,
          separated: true,
          onSelect: () => actions.bringToFront(id),
        },
        { key: 'back', label: t('viewer.menu.sendToBack'), icon: faAnglesDown, onSelect: () => actions.sendToBack(id) },
        {
          key: 'delete',
          label: t('common.delete'),
          icon: faTrashCan,
          shortcut: 'Del',
          destructive: true,
          separated: true,
          onSelect: () => actions.remove([id]),
        },
      ];
    }

    const view: MenuItem[] = [
      {
        key: 'zoomIn',
        label: t('viewer.zoomIn'),
        icon: faMagnifyingGlassPlus,
        shortcut: `${mod} +`,
        separated: true,
        onSelect: onZoomIn,
      },
      {
        key: 'zoomOut',
        label: t('viewer.zoomOut'),
        icon: faMagnifyingGlassMinus,
        shortcut: `${mod} −`,
        onSelect: onZoomOut,
      },
      { key: 'download', label: t('common.download'), icon: faDownload, separated: true, onSelect: onDownload },
    ];
    if (!canEdit) {
      return [
        {
          key: 'copyText',
          label: t('viewer.menu.copyText'),
          icon: faCopy,
          shortcut: `${mod} C`,
          disabled: !hasTextSelection,
          onSelect: () => void actions.copyText(),
        },
        ...view,
      ];
    }

    const { page, point } = target;
    return [
      {
        key: 'addText',
        label: t('viewer.menu.addTextHere'),
        icon: faTextHeight,
        onSelect: () => actions.addTextAt(page, point),
      },
      {
        key: 'addShape',
        label: t('viewer.menu.addShape'),
        icon: faShapes,
        children: SHAPE_TOOLS.map(({ tool, icon, labelKey }) => ({
          key: tool,
          label: t(labelKey),
          icon,
          onSelect: () => onTool(tool),
        })),
      },
      {
        key: 'paste',
        label: t('viewer.menu.paste'),
        icon: faPaste,
        shortcut: `${mod} V`,
        disabled: !actions.canPaste(),
        onSelect: () => actions.paste({ page, point }),
      },
      ...view,
    ];
  }, [menu, canEdit, actions, onEditStyle, onTool, onZoomIn, onZoomOut, onDownload, hasTextSelection, t]);
}
