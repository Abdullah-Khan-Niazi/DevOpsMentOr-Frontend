/**
 * Browser-side half of the OAuth sign-in binding.
 *
 * Before leaving for the provider, this tab makes a random secret (the verifier) and keeps it in
 * sessionStorage, which survives the round trip in the same tab but is never sent anywhere. Only its
 * SHA-256 hash (the challenge) travels with the start request. The sign-in ticket the backend hands
 * back can then only be redeemed by presenting the verifier, so a ticket that leaks cannot be used
 * from another browser.
 */
const VERIFIER_KEY = 'dm_oauth_verifier';

function base64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function readVerifier(): string | null {
  try {
    return window.sessionStorage.getItem(VERIFIER_KEY);
  } catch {
    return null;
  }
}

let inFlight: Promise<string | null> | null = null;

/** The stored verifier for the flow this tab started, if any. Single use: it is removed when read. */
export function takeOAuthVerifier(): string | null {
  const verifier = readVerifier();
  inFlight = null;
  try {
    window.sessionStorage.removeItem(VERIFIER_KEY);
  } catch {
    // storage unavailable: nothing to clean up
  }
  return verifier;
}

async function sha256Challenge(verifier: string): Promise<string> {
  const digest = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

/**
 * The S256 challenge for this tab's pending sign in. Every provider button on the page shares one
 * verifier (a second one would overwrite the first and break whichever button was pressed).
 */
export function getOAuthChallenge(): Promise<string | null> {
  if (!window.crypto?.subtle) return Promise.resolve(null);
  inFlight ??= (async () => {
    let verifier = readVerifier();
    if (!verifier) {
      verifier = base64Url(window.crypto.getRandomValues(new Uint8Array(32)));
      try {
        window.sessionStorage.setItem(VERIFIER_KEY, verifier);
      } catch {
        return null;
      }
    }
    return sha256Challenge(verifier);
  })();
  return inFlight;
}
