import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { getErrorMessage } from "../api/axiosInstance";

export function useFetch(
  fetcher,
  deps = [],
  { immediate = true } = {}
) {
  const fetcherRef = useRef(fetcher);
  const requestId = useRef(0);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(immediate));
  const [error, setError] = useState(null);

  useEffect(() => {
    fetcherRef.current = fetcher;
  }, [fetcher]);

  const run = useCallback(async (args = []) => {
    const currentRequest = ++requestId.current;

    try {
      const result = await fetcherRef.current(...args);

      if (currentRequest === requestId.current) {
        setData(result);
        setError(null);
      }

      return result;
    } catch (err) {
      if (currentRequest === requestId.current) {
        setError(getErrorMessage(err));
      }

      return null;
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false);
      }
    }
  }, []);

  const refetch = useCallback(
    (...args) => {
      setLoading(true);
      setError(null);
      return run(args);
    },
    [run]
  );

  useEffect(() => {
    if (!immediate) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    setError(null);
    void run([]);

    return () => {
      requestId.current += 1;
    };

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, immediate, run]);

  return {
    data,
    loading,
    error,
    refetch,
    setData,
  };
}
