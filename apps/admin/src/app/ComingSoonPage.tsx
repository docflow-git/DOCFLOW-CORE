import { Hammer } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { Card, EmptyState, PageHeader } from '@/shared/ui';
import { allNav } from './nav';

export function ComingSoonPage() {
  const { pathname } = useLocation();
  const title = allNav.find((n) => n.to === pathname)?.label ?? 'Page not found';
  return (
    <>
      <PageHeader title={title} subtitle="This section is not built yet." />
      <Card><EmptyState icon={Hammer} text="Coming soon." /></Card>
    </>
  );
}
