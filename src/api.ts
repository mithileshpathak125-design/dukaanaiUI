import type {
  Category,
  DashboardReport,
  Invoice,
  Party,
  Payment,
  Product,
  Session,
  StockItem,
  Unit,
  Warehouse
} from "./types";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
const SESSION_KEY = "dukaanai.session";

export function readSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as Session;
    if (!session.accessToken || new Date(session.expiresAt).getTime() <= Date.now()) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return session;
  } catch {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export function saveSession(session: Session): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const session = readSession();
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (session?.accessToken) headers.set("Authorization", `Bearer ${session.accessToken}`);

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new ApiError(`Could not connect to DukaanAI${API_BASE ? ` at ${API_BASE}` : ""}. Check the backend URL and that the server is running.`, 0);
  }

  if (!response.ok) {
    let message = `Request failed (${response.status}).`;
    try {
      const body: unknown = await response.json();
      if (body && typeof body === "object") {
        const detail = "detail" in body && typeof body.detail === "string" ? body.detail : null;
        const title = "title" in body && typeof body.title === "string" ? body.title : null;
        const error = "message" in body && typeof body.message === "string" ? body.message : null;
        message = detail || error || title || message;
      }
    } catch {
      // Some authentication and validation responses have no JSON body.
    }
    throw new ApiError(message, response.status);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

function json(method: string, value?: unknown): RequestInit {
  return { method, ...(value === undefined ? {} : { body: JSON.stringify(value) }) };
}

export const api = {
  login: (email: string, password: string, businessId?: string) =>
    request<Session>("/api/v1/auth/login", json("POST", { email, password, ...(businessId ? { businessId } : {}) })),
  register: (data: Record<string, unknown>) =>
    request<{ businessId: string }>("/api/v1/businesses/register", json("POST", data)),
  logout: () => request<void>("/api/v1/auth/logout", json("POST")),
  dashboard: () => request<DashboardReport>("/api/v1/reports/dashboard"),
  products: (search = "") => request<Product[]>(`/api/v1/products${search ? `?search=${encodeURIComponent(search)}` : ""}`),
  categories: () => request<Category[]>("/api/v1/categories"),
  units: () => request<Unit[]>("/api/v1/units"),
  parties: (type?: string, search = "") => {
    const query = new URLSearchParams();
    if (type) query.set("type", type);
    if (search) query.set("search", search);
    return request<Party[]>(`/api/v1/parties${query.size ? `?${query}` : ""}`);
  },
  invoices: (kind: "sales" | "purchases") =>
    request<Invoice[]>(`/api/v1/${kind}/invoices`),
  stock: () => request<StockItem[]>("/api/v1/inventory/stock"),
  warehouses: () => request<Warehouse[]>("/api/v1/inventory/warehouses"),
  payments: () => request<Payment[]>("/api/v1/payments"),
  salesReport: () => request<Record<string, number>>("/api/v1/reports/sales"),
  purchasesReport: () => request<Record<string, number>>("/api/v1/reports/purchases"),
  receivables: () => request<Array<{ partyId: string; partyName: string; invoiceCount: number; outstanding: number }>>("/api/v1/reports/receivables"),
  payables: () => request<Array<{ partyId: string; partyName: string; invoiceCount: number; outstanding: number }>>("/api/v1/reports/payables"),
  createProduct: (data: Record<string, unknown>) => request<Product>("/api/v1/products", json("POST", data)),
  createParty: (data: Record<string, unknown>) => request<Party>("/api/v1/parties", json("POST", data)),
  createCategory: (name: string) => request<Category>("/api/v1/categories", json("POST", { name })),
  createInvoice: (kind: "sales" | "purchases", data: Record<string, unknown>) =>
    request<Invoice>(`/api/v1/${kind}/invoices`, json("POST", data)),
  postInvoice: (kind: "sales" | "purchases", id: string) =>
    request<Invoice>(`/api/v1/${kind}/invoices/${id}/post`, json("POST")),
  createPayment: (kind: "receipts" | "outgoing", data: Record<string, unknown>) =>
    request<Payment>(`/api/v1/payments/${kind}`, {
      ...json("POST", data),
      headers: { "Idempotency-Key": crypto.randomUUID() }
    }),
  adjustStock: (data: Record<string, unknown>) => request("/api/v1/inventory/adjustments", json("POST", data)),
  downloadPdf: async (path: string, filename: string) => {
    const session = readSession();
    const response = await fetch(`${API_BASE}${path}`, {
      headers: session?.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : {}
    });
    if (!response.ok) throw new ApiError(`Could not download the report (${response.status}).`, response.status);
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }
};

export const apiBaseUrl = API_BASE || "same-origin via Vite proxy";
