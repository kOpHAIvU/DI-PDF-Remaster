import { Core } from '@pdftron/webviewer';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '~/services/apiClient';
import { pdfService } from '~/services/pdfService';

import { useAnnotationAutosave } from '../hooks/useAnnotationAutosave';

vi.mock('~/services/pdfService', () => ({ pdfService: { saveAnnotations: vi.fn() } }));
vi.mock('~/utils/indexedDB', () => ({ updateXFDF: vi.fn().mockResolvedValue(undefined) }));

const saveAnnotations = vi.mocked(pdfService.saveAnnotations);
const manager = { exportAnnotations: vi.fn().mockResolvedValue('<xfdf />') } as unknown as Core.AnnotationManager;

const setup = () => renderHook(() => useAnnotationAutosave('pdf-1', manager, true));

describe('useAnnotationAutosave', () => {
  beforeEach(() => saveAnnotations.mockReset());

  it('walks Saved → Unsaved → Saved', async () => {
    saveAnnotations.mockResolvedValue({} as never);
    const { result } = setup();
    expect(result.current.status.state).toBe('saved');

    act(() => result.current.markDirty());
    expect(result.current.status.state).toBe('unsaved');
    expect(result.current.hasPendingWork).toBe(true);

    await act(() => result.current.save());
    expect(result.current.status).toEqual({ state: 'saved', failure: null });
    expect(result.current.hasPendingWork).toBe(false);
  });

  it('shows Failed after a network error and recovers on retry', async () => {
    saveAnnotations.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const { result } = setup();
    act(() => result.current.markDirty());

    await act(() => result.current.save());
    expect(result.current.status).toEqual({ state: 'failed', failure: 'network' });

    // A new edit while failed keeps the failure on screen until a save works.
    act(() => result.current.markDirty());
    expect(result.current.status.state).toBe('failed');

    saveAnnotations.mockResolvedValueOnce({} as never);
    await act(() => result.current.save());
    expect(result.current.status.state).toBe('saved');
  });

  it('marks a 413 as too large', async () => {
    saveAnnotations.mockRejectedValueOnce(new ApiError('Payload Too Large', 413));
    const { result } = setup();
    act(() => result.current.markDirty());
    await act(() => result.current.save());
    expect(result.current.status).toEqual({ state: 'failed', failure: 'tooLarge' });
  });

  it('stops saving after a 403', async () => {
    saveAnnotations.mockRejectedValueOnce(new ApiError('Forbidden', 403));
    const { result } = setup();
    act(() => result.current.markDirty());
    await act(() => result.current.save());
    expect(result.current.status).toEqual({ state: 'failed', failure: 'noAccess' });
    expect(result.current.hasPendingWork).toBe(false);

    await act(() => result.current.save());
    expect(saveAnnotations).toHaveBeenCalledTimes(1);
  });
});
