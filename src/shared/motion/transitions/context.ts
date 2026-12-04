import { createContext, useContext } from 'react';

export interface PageTransitionApi {
  /** True while an overlay is animating (navigation clicks are blocked). */
  isTransitioning: boolean;
  /**
   * Navigate with the matching transition for the destination:
   * 'hyperspace' plays the warp jump-in first (About only), otherwise the
   * normal rules apply (pixel dissolve into About, paper dissolve when leaving it).
   */
  navigateWithTransition: (
    to: string,
    opts?: { via?: 'footer-hyperspace'; origin?: { x: number; y: number } },
  ) => void;
}

export const PageTransitionContext = createContext<PageTransitionApi>({
  isTransitioning: false,
  navigateWithTransition: () => undefined,
});

/** Read the transition API exported by `PageTransitionProvider`. */
export function usePageTransition(): PageTransitionApi {
  return useContext(PageTransitionContext);
}
