import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { EmptyState, ErrorState, LoadingRows } from './states';

interface Props {
  status: 'idle' | 'loading' | 'ready' | 'error';
  error?: string;
  onRetry: () => void;
  isEmpty: boolean;
  emptyText: string;
  emptyIcon?: LucideIcon;
  emptyAction?: ReactNode;
  children: ReactNode;
}

/** loading skeleton → error with retry → empty state → content */
export function AsyncBoundary({ status, error, onRetry, isEmpty, emptyText, emptyIcon, emptyAction, children }: Props) {
  if (status === 'idle' || status === 'loading') return <LoadingRows />;
  if (status === 'error') return <ErrorState message={error ?? 'Something went wrong'} onRetry={onRetry} />;
  if (isEmpty) return <EmptyState icon={emptyIcon} text={emptyText} action={emptyAction} />;
  return <>{children}</>;
}
