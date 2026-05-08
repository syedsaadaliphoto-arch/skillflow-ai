import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { ContentBundle } from '../types/domain';
import { loadContent } from '../lib/content';

interface ContentContextValue {
  bundle: ContentBundle | null;
  loading: boolean;
  error: string | null;
}

const ContentContext = createContext<ContentContextValue>({
  bundle: null,
  loading: true,
  error: null,
});

export function ContentProvider({ children }: { children: ReactNode }) {
  const [bundle, setBundle] = useState<ContentBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadContent()
      .then((b) => {
        if (!cancelled) setBundle(b);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load content');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <ContentContext.Provider value={{ bundle, loading, error }}>{children}</ContentContext.Provider>
  );
}

export function useContent(): ContentContextValue {
  return useContext(ContentContext);
}
