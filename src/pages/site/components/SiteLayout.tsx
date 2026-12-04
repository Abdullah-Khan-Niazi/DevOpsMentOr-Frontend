import { useContext, type ReactNode } from 'react';
import { SiteHeader } from './SiteHeader';
import { SiteFooter } from './SiteFooter';
import { SiteShellContext } from './siteShellContext';
import '../styles/site.css';

interface SiteLayoutProps {
  children: ReactNode;
  showFooter?: boolean;
}

// SiteLayout wraps every public platform page.
// It resets the app-shell's overflow:hidden without touching globals.css body/html rules,
// forces --color-bg-void as the page canvas, and renders SiteHeader + SiteFooter around the page content.

export function SiteLayout({ children, showFooter = true }: SiteLayoutProps) {
  const inShell = useContext(SiteShellContext);
  if (inShell) {
    return (
      <>
        <main className="site-main">{children}</main>
        {showFooter && <SiteFooter />}
      </>
    );
  }
  return (
    // .site-root: overrides #root overflow:hidden, sets bg-void, sets font-body
    <div className="site-root">
      <SiteHeader />

      {/* Main content, padded below the fixed header */}
      <main className="site-main">{children}</main>

      {showFooter && <SiteFooter />}
    </div>
  );
}
