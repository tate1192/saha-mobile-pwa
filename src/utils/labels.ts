import type { JobStatus } from '@/src/api/types';
import type { AppColors } from '@/src/theme';

export const JOB_STATUS: Record<JobStatus, { label: string; variant: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }> = {
  draft: { label: 'Taslak', variant: 'neutral' },
  planned: { label: 'Planlandı', variant: 'info' },
  progress: { label: 'Devam ediyor', variant: 'warning' },
  done: { label: 'Tamamlandı', variant: 'success' },
  cancel: { label: 'İptal', variant: 'danger' },
};

export function priorityColor(priority: string, colors: AppColors): string {
  switch (priority) {
    case '3':
      return colors.dangerText;
    case '2':
      return colors.warning;
    case '1':
      return colors.info;
    default:
      return colors.muted;
  }
}
