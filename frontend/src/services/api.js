import axios from "axios";
import { useEffect, useState } from "react";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  withCredentials: true,
  timeout: 25000,
});
export default api;

export function errorText(error) {
  return error.response?.data?.message || "Couldn’t reach ShopKart. Check your connection and try again.";
}

// Ignore outdated responses when a filter changes or the customer switches accounts.
export function useResource(url, owner = "public") {
  const [result, setResult] = useState({});
  const [revision, setRevision] = useState(0);
  const key = JSON.stringify([url, owner, revision]);
  useEffect(() => {
    if (!owner) return;
    const controller = new AbortController();
    api
      .get(url, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setResult({ key, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ key, error: errorText(error) });
      });
    return () => controller.abort();
  }, [key, owner, url]);
  const current = key === result.key;
  return {
    loading: Boolean(owner && !current),
    error: current ? result.error : null,
    data: current ? result.data : null,
    reload: () => setRevision((value) => value + 1),
    update: (data) => setResult({ key, data }),
  };
}
