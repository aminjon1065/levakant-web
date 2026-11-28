'use client';

import { useEffect } from 'react';

/**
 * Takes a visitor who opened a share link to the layout itself. Done in the browser on purpose: a server
 * redirect would send messengers' preview robots to the main page, and every link would look the same.
 */
export function ShareRedirect({ to }: { to: string }) {
  useEffect(() => {
    window.location.replace(to);
  }, [to]);
  return null;
}
