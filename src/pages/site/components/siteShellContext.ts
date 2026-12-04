import { createContext } from 'react';

/** True under `SiteShell`: the header is already mounted once for every site route. */
export const SiteShellContext = createContext(false);
