import axios from "axios";

export const getBaseUrl = (): string => {
  // In server runtime (e.g., Next.js functions/SSR), use the Vercel service binding
  if (typeof window === "undefined") {
    if (process.env.API_URL) {
      const internalUrl = process.env.API_URL.replace(/\/$/, "");
      return internalUrl.endsWith("/api") ? internalUrl : `${internalUrl}/api`;
    }
    if (process.env.NEXT_PUBLIC_API_URL) {
      const publicUrl = process.env.NEXT_PUBLIC_API_URL.replace(/\/$/, "");
      return publicUrl.endsWith("/api") ? publicUrl : `${publicUrl}/api`;
    }
    return "http://localhost:3000/api";
  }

  // If a public API URL is explicitly configured in environment variables
  if (process.env.NEXT_PUBLIC_API_URL) {
    const publicUrl = process.env.NEXT_PUBLIC_API_URL.replace(/\/$/, "");
    return publicUrl.endsWith("/api") ? publicUrl : `${publicUrl}/api`;
  }

  // In the browser under Vercel Services, requests route through the top-level rewrite on the same domain
  return "/api";
};

let authToken: string | null = null;
let tokenResolver: (() => Promise<string | null>) | null = null;

export const setApiAuthToken = (token: string | null) => {
  authToken = token;
};

export const setApiTokenResolver = (resolver: () => Promise<string | null>) => {
  tokenResolver = resolver;
};

export const api = axios.create({
  withCredentials: true,
});

api.interceptors.request.use(async (config) => {
  if (!config.baseURL) {
    config.baseURL = getBaseUrl();
  }

  let token = authToken;
  if (!token && tokenResolver && typeof window !== "undefined") {
    try {
      token = await tokenResolver();
      if (token) authToken = token;
    } catch {
      // Ignore resolution errors on unauthenticated/public requests
    }
  }

  if (token) {
    config.headers = config.headers || {};
    if (!config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }

  return config;
});
