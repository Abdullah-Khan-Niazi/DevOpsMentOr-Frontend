import { useSessionValidator } from '@/features/auth/hooks/useSessionValidator';
import { usePointerSpotlight } from '@/shared/hooks';
import { ToastViewport } from '@/shared/components/Toast';
import { AppRoutes } from './routes';
import { ScrollToTop } from './ScrollToTop';

export default function App() {
  useSessionValidator();
  usePointerSpotlight();
  return (
    <>
      <ScrollToTop />
      <AppRoutes />
      <ToastViewport />
    </>
  );
}
