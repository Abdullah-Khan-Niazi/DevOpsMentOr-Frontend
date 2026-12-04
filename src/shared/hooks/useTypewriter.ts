import { useEffect, useState } from 'react';

/**
 * Types `text` out one character at a time and restarts whenever `text` changes.
 * Under `prefers-reduced-motion` the full text is returned immediately.
 */
export function useTypewriter(text: string, msPerChar = 34): { typed: string; done: boolean } {
  const [state, setState] = useState({ text, count: 0 });
  const [reduced] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  if (state.text !== text) setState({ text, count: 0 });

  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => {
      setState((prev) => {
        if (prev.text !== text || prev.count >= text.length) return prev;
        return { ...prev, count: prev.count + 1 };
      });
    }, msPerChar);
    return () => window.clearInterval(id);
  }, [text, msPerChar, reduced]);

  const count = reduced ? text.length : Math.min(state.count, text.length);
  return { typed: text.slice(0, count), done: count >= text.length };
}
