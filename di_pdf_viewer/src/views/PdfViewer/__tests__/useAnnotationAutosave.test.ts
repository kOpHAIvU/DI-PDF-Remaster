import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '~/services/apiClient';

import { useAnnotationAutosave } from '../hooks/useAnnotationAutosave';

const saveAnnotations = vi.fn<(options?: { keepalive?: boolean }) => Promise<void>>();

const setup = () => renderHook(() => useAnnotationAutosave(saveAnnotations, true));

describe('useAnnotationAutosave', () => {
  beforeEach(() => saveAnnotations.mockReset());

  it('walks Saved → Unsaved → Saved', async () => {
    saveAnnotations.mockResolvedValue(undefined);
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

    saveAnnotations.mockResolvedValueOnce(undefined);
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
