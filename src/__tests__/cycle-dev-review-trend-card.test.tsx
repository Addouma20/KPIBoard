/* @vitest-environment jsdom */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import CycleDevReviewTrendCard from '../components/kpi-cards/CycleDevReviewTrendCard';

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  ComposedChart: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  CartesianGrid: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: () => null,
  Legend: () => null,
  Line: () => null,
}));

describe('CycleDevReviewTrendCard', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          {
            sprintId: 101,
            sprintName: 'Sprint 101',
            avgCycleDevTimeHours: 18,
            totalReworkCount: 3,
          },
        ],
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('requests trend data with a fixed 10-sprint window', async () => {
    render(<CycleDevReviewTrendCard boardId={20816} />);

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/kpi/trend?boardId=20816&last=10');
    });

    expect(screen.getByText('10 derniers sprints')).toBeTruthy();
  });
});
