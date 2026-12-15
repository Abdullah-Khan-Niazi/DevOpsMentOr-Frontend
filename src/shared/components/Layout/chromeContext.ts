import { createContext, useContext } from 'react';

export const ChromeContext = createContext(false);

/** True when rendered inside an `AppChrome`, so a page can avoid wrapping itself twice. */
export function useInsideChrome(): boolean {
  return useContext(ChromeContext);
}
