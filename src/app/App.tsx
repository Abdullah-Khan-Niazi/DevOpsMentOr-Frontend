import { useSessionValidator } from '@/features/auth/hooks/useSessionValidator';
import { useTooltipDismiss } from '@/shared/hooks/useTooltipDismiss';
import { ToastViewport } from '@/shared/components/Toast';
import { AppRoutes } from './routes';
import { PageViewBeacon } from './PageViewBeacon';
import { RouteFocus } from './RouteFocus';
import { ScrollToTop } from './ScrollToTop';

export default function App() {
  useSessionValidator();
  useTooltipDismiss();
  return (
    <>
      <ScrollToTop />
      <RouteFocus />
      <PageViewBeacon />
      <AppRoutes />
      <ToastViewport />
    </>
  );
}
