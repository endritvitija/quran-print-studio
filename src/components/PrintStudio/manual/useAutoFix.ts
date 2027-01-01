import { useEffect, useState } from 'react';

import type { Book } from '../engine/book';
import type { Page } from '../engine/paginate';

import { autoFix, FixResult } from './optimizePage';

interface Request {
  source: Book;
  target: Page;
  neighbor?: number;
  result?: FixResult;
  error?: string;
}

export default function useAutoFix(book: Book | undefined, page: Page | undefined, ready: boolean) {
  const [request, set] = useState<Request>();
  const active =
    ready && request?.source === book && request?.target === page ? request : undefined;
  useEffect(() => {
    if (!active) {
      if (request) set(undefined);
      return undefined;
    }
    if (active.result || active.error) return undefined;
    // Give the browser a frame to paint the progress state before measuring the page.
    let timer: number;
    const frame = requestAnimationFrame(() => {
      timer = window.setTimeout(() => {
        try {
          const result = autoFix(active.source, active.target, active.neighbor);
          set({ ...active, result });
        } catch (error) {
          set({ ...active, error: (error as Error).message });
        }
      }, 0);
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [active, request]);
  return {
    active,
    dismiss: () => set(undefined),
    start: (target: Page, neighbor?: number) => {
      if (book && ready) set({ source: book, target, neighbor });
    },
  };
}
