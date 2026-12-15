import { useLocation } from 'react-router-dom';
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';
import { titleForPath } from './routeTitles';

/** Keeps the browser tab title in step with the route ("Pricing · DevOpsMentOr"). */
export function RouteTitle() {
  const { pathname } = useLocation();
  useDocumentTitle(titleForPath(pathname));
  return null;
}
