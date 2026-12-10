import axios, { AxiosError } from 'axios';

const TOKEN_KEY = 'ct_token';
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t: string | null) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

const VIEW_KEY = 'ct_view_as';
/** Family sharing: id of the family member whose data is being viewed (read-only), or null for your own. */
export const getViewAs = () => localStorage.getItem(VIEW_KEY);
export const setViewAs = (id: string | null) => (id ? localStorage.setItem(VIEW_KEY, id) : localStorage.removeItem(VIEW_KEY));

export const http = axios.create({ baseURL: import.meta.env.VITE_API_URL ?? '/api' });

http.interceptors.request.use((config) => {
  const t = getToken();
  if (t) config.headers.Authorization = `Bearer ${t}`;
  const v = getViewAs();
  // family management and auth always act on yourself
  if (v && !(config.url ?? '').match(/^\/(family|auth|settings)/)) config.headers['X-View-As'] = v;
  return config;
});

http.interceptors.response.use(
  (r) => r,
  (err: AxiosError) => {
    const url = err.config?.url ?? '';
    // wrong-password 401s from login/register must reach the form; any other 401 (incl. /auth/me
    // for a deleted user or expired token) means the session is stale
    if (err.response?.status === 401 && !/^\/auth\/(login|register)/.test(url)) {
      setToken(null);
      setViewAs(null);
      if (!location.pathname.startsWith('/login')) location.assign('/login');
    }
    return Promise.reject(err);
  },
);

type Params = Record<string, string | number | boolean | undefined | null>;
const clean = (p?: Params) => (p ? Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== null && v !== '')) : undefined);

/** All endpoints respond { success, data } - these helpers unwrap `data`. */
export const api = {
  get: async <T>(url: string, params?: Params) => (await http.get(url, { params: clean(params) })).data.data as T,
  post: async <T>(url: string, body?: unknown) => (await http.post(url, body)).data.data as T,
  put: async <T>(url: string, body?: unknown) => (await http.put(url, body)).data.data as T,
  del: async <T = { deleted: boolean }>(url: string) => (await http.delete(url)).data.data as T,
};

export interface ApiErrorInfo {
  code: string;
  message: string;
  details?: any;
}

export function parseError(e: unknown): ApiErrorInfo {
  const ax = e as AxiosError<{ error?: ApiErrorInfo }>;
  if (ax?.response?.data?.error) return ax.response.data.error;
  if (ax?.code === 'ERR_NETWORK') return { code: 'NETWORK', message: 'Cannot reach the server. Is the API running?' };
  return { code: 'UNKNOWN', message: (e as Error)?.message ?? 'Something went wrong' };
}
export const errorMessage = (e: unknown) => parseError(e).message;

/** Authenticated file download (export). */
export async function downloadFile(url: string, params?: Params) {
  const res = await http.get(url, { params: clean(params), responseType: 'blob' });
  const cd = (res.headers['content-disposition'] as string | undefined) ?? '';
  const name = /filename="?([^"]+)"?/.exec(cd)?.[1] ?? 'export';
  const href = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  a.click();
  URL.revokeObjectURL(href);
}
