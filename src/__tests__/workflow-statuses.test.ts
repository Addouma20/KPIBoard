import { describe, expect, it } from 'vitest';
import { isInProgressStatus } from '../config/workflow-statuses.config';

describe('workflow status aliases', () => {
  it('treats Ready for test as in-progress', () => {
    expect(isInProgressStatus('Ready for test')).toBe(true);
    expect(isInProgressStatus('ready for tests')).toBe(true);
  });
});
