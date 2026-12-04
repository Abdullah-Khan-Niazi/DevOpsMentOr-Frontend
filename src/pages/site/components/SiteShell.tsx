import { Outlet } from 'react-router-dom';
import { SiteHeader } from './SiteHeader';
import { SiteShellContext } from './siteShellContext';
import '../styles/site.css';

/**
 * Layout route for the public site. The header mounts once and persists across site
 * navigation, so its tab indicator slides between pages instead of remounting with each one.
 * Pages still wrap themselves in `SiteLayout`, which renders only `<main>` + footer here.
 */
export function SiteShell() {
  return (
    <SiteShellContext.Provider value>
      <div className="site-root">
        <SiteHeader />
        <Outlet />
      </div>
    </SiteShellContext.Provider>
  );
}

export default SiteShell;
