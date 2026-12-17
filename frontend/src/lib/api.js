import axios from "axios";
import { QueryClient, useQuery } from "@tanstack/react-query";
export const client = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 15000 } },
});
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api/v1/",
  withCredentials: true,
});
export const toast = (message) =>
  window.dispatchEvent(new CustomEvent("toast", { detail: message }));
let access = "",
  refresh;
export function session(t) {
  access = t;
  if (t) localStorage.setItem("veyra-session", "1");
  else localStorage.removeItem("veyra-session");
  client.removeQueries({ predicate: (q) => q.queryKey[0] !== "me/" });
  if (!t) client.setQueryData(["me/"], null);
}
api.interceptors.request.use((c) => {
  if (access && !c.url.startsWith("auth/"))
    c.headers.Authorization = "Bearer " + access;
  return c;
});
api.interceptors.response.use(
  (r) => r.data,
  async (e) => {
    let c = e.config;
    if (e.response?.status === 401 && !c.retry && !c.url.startsWith("auth/")) {
      c.retry = true;
      try {
        refresh ??= api.post("auth/refresh/").finally(() => (refresh = null));
        access = (await refresh).access;
        return api(c);
      } catch {
        access = "";
        client.setQueryData(["me/"], null);
        throw e;
      }
    }
    const data = e.response?.data;
    if (c.url !== "auth/refresh/" && !c.silent)
      toast(
        typeof data === "object"
          ? Object.values(data).flat().join(" ")
          : "Could not reach Veyra. Please try again.",
      );
    throw e;
  },
);
export const useData = (url, enabled = true, refetchInterval = false) =>
  useQuery({
    queryKey: [url],
    queryFn: async () => {
      if (url === "me/" && !access) {
        if (!localStorage.getItem("veyra-session")) return null;
        try {
          access = (await api.post("auth/refresh/")).access;
        } catch {
          localStorage.removeItem("veyra-session");
          return null;
        }
      }
      return api.get(url);
    },
    enabled,
    refetchInterval,
  });
export const money = (x) => "₹" + Number(x).toLocaleString("en-IN");
export async function act(url, data, msg) {
  try {
    const res = await api.post(url, data);
    client.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "quote" });
    if (msg) toast(msg);
    return res;
  } catch {
    return null;
  }
}
