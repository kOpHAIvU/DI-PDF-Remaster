import { beforeEach, describe, expect, it } from 'vitest';

import { hasInAppHistory, recordVisit, resetNavigationHistory } from './navigationHistory';

describe('navigationHistory', () => {
  beforeEach(() => resetNavigationHistory());

  it('has no in-app history on the first page of the tab', () => {
    recordVisit('/file/1');
    expect(hasInAppHistory()).toBe(false);
  });

  it('counts the same path once (Strict Mode runs effects twice)', () => {
    recordVisit('/file/1');
    recordVisit('/file/1');
    expect(hasInAppHistory()).toBe(false);
  });

  it('has in-app history after moving to another page', () => {
    recordVisit('/');
    recordVisit('/file/1');
    expect(hasInAppHistory()).toBe(true);
  });
});
