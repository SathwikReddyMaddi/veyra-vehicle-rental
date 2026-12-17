import axios from "axios";
import { QueryClient, useQuery } from "@tanstack/react-query";
export const client = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 15000 } },
});
// The first Vercel deploy reserves a domain before Render is connected.
export const preview = import.meta.env.VITE_API_URL === "/api/v1/";
async function previewData(url) {
  if (url === "me/") return null;
  const { default: sample } = await import("./preview.json");
  const path = url.split("?")[0];
  if (path === "content/") return sample.content;
  if (path === "vehicles/") return sample.vehicles;
  if (path.startsWith("vehicles/"))
    return (
      sample.vehicles.find((v) => v.id === Number(path.split("/")[1])) ?? null
    );
  return null;
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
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
  (r) => {
    if (r.headers["content-type"]?.includes("text/html")) {
      toast("The booking service is unavailable. Please try again later.");
      throw new Error("Expected an API response, received HTML.");
    }
    return r.data;
  },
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
      if (preview) return previewData(url);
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
  if (preview) {
    toast("Preview only. Connect the booking service to continue.");
    return null;
  }
  try {
    const res = await api.post(url, data);
    client.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "quote" });
    if (msg) toast(msg);
    return res;
  } catch {
    return null;
  }
}
