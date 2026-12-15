import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { PageTransitionProvider } from '@/shared/motion/transitions/PageTransitionProvider';
import { SkipLink } from '@/shared/components/SkipLink';
import { SiteHeader } from './SiteHeader';
import { SiteShellContext } from './siteShellContext';
import '../styles/site.css';

/**
 * Layout route for the public site. The header mounts once and persists across site
 * navigation, so its tab indicator slides between pages instead of remounting with each one.
 * Pages still wrap themselves in `SiteLayout`, which renders only `<main>` + footer here.
 */
export function SiteShell() {
  // Hide the visual scrollbar on marketing pages only (scrolling itself is untouched).
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('site-no-scrollbar');
    return () => root.classList.remove('site-no-scrollbar');
  }, []);

  return (
    <SiteShellContext.Provider value>
      <PageTransitionProvider>
        <div className="site-root">
          <SkipLink />
          <SiteHeader />
          <Outlet />
        </div>
      </PageTransitionProvider>
    </SiteShellContext.Provider>
  );
}

export default SiteShell;
