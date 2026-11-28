import { useCallback, useEffect, useRef, useState } from 'react';
import { subscribe } from './api';

/**
 * Loads async data from the api layer and reloads when the store changes
 * (same tab or another tab). `keys` limits reloads to relevant collections.
 */
export default function useData(loader, deps = [], keys = null) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const load = useCallback(async (silent = false) => {
    if (!silent) setState((s) => ({ ...s, loading: true }));
    try {
      const data = await loaderRef.current();
      setState({ data, loading: false, error: null });
    } catch (error) {
      setState({ data: null, loading: false, error });
    }
  }, []);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(
    () =>
      subscribe((key) => {
        if (!keys || keys.includes(key)) load(true);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [load]
  );

  return { ...state, reload: load };
}
