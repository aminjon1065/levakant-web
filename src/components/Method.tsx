import type { ReactNode } from 'react';

/**
 * A method note that stays out of the way: where the model comes from, how the sun is calculated, what a picture
 * leaves out. Closed, it is one quiet line; the text is in the page either way (search, screen readers, print).
 */
export function Method({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <details className={'mth' + (className ? ' ' + className : '')}>
      <summary>{title}</summary>
      <p>{children}</p>
    </details>
  );
}
