import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  Activity, ArrowDownLeft, ArrowDownToLine, ArrowRight, ArrowUpRight,
  Boxes, BriefcaseBusiness, Check, ChevronDown, CircleHelp, ClipboardList, CreditCard,
  FileBarChart2, LayoutDashboard, LoaderCircle, LogOut, Menu, Package, Plus, Search,
  ShoppingBag, Sparkles, Store, Users, Wallet, X
} from "lucide-react";
import { api, ApiError, apiBaseUrl, clearSession, readSession, saveSession } from "./api";
import type { Category, DashboardReport, Invoice, Party, Payment, Product, Session, StockItem, Unit, Warehouse } from "./types";

type PageKey = "overview" | "sales" | "purchases" | "inventory" | "products" | "parties" | "payments" | "reports";
type Notice = { tone: "success" | "error"; message: string };

const navigation: Array<{ key: PageKey; label: string; icon: typeof LayoutDashboard; section: string }> = [
  { key: "overview", label: "Overview", icon: LayoutDashboard, section: "Workspace" },
  { key: "sales", label: "Sales", icon: ArrowUpRight, section: "Workspace" },
  { key: "purchases", label: "Purchases", icon: ShoppingBag, section: "Workspace" },
  { key: "inventory", label: "Inventory", icon: Boxes, section: "Manage" },
  { key: "products", label: "Products", icon: Package, section: "Manage" },
  { key: "parties", label: "Customers & suppliers", icon: Users, section: "Manage" },
  { key: "payments", label: "Payments", icon: Wallet, section: "Manage" },
  { key: "reports", label: "Reports", icon: FileBarChart2, section: "Insights" }
];

const pageMeta: Record<PageKey, { title: string; description: string; action?: string }> = {
  overview: { title: "Good business starts here.", description: "Here’s what’s happening with your business today." },
  sales: { title: "Sales", description: "Keep every customer order moving.", action: "New sale" },
  purchases: { title: "Purchases", description: "Stay on top of what’s coming in.", action: "New purchase" },
  inventory: { title: "Inventory", description: "Know what’s on hand, wherever it lives.", action: "Adjust stock" },
  products: { title: "Products", description: "Your catalog, organized and ready to sell.", action: "Add product" },
  parties: { title: "Customers & suppliers", description: "The people who keep your business moving.", action: "Add contact" },
  payments: { title: "Payments", description: "A clear view of money in and money out.", action: "Record payment" },
  reports: { title: "Reports", description: "A simple picture of your business health." }
};

function money(value: number | string | null | undefined, currency = "INR"): string {
  const amount = Number(value ?? 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency", currency, maximumFractionDigits: 0
  }).format(Number.isFinite(amount) ? amount : 0);
}

function shortDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

function initials(value: string): string {
  return value.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "D";
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-brand text-white shadow-sm">
        <Store size={21} strokeWidth={2.2} />
      </div>
      {!compact && <div>
        <div className="font-display text-[16px] font-extrabold leading-tight tracking-[-.04em] text-ink">dukaan<span className="text-brand">ai</span></div>
        <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-[.13em] text-muted">Business desk</div>
      </div>}
    </div>
  );
}

function Button({
  children, onClick, variant = "primary", type = "button", disabled = false, className = ""
}: {
  children: ReactNode; onClick?: () => void; variant?: "primary" | "secondary" | "ghost" | "danger";
  type?: "button" | "submit"; disabled?: boolean; className?: string;
}) {
  const common = "inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-[13px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";
  const variants = {
    primary: "bg-brand text-white shadow-sm hover:bg-[#117958]",
    secondary: "border border-line bg-white text-ink hover:border-[#cbd8d1] hover:bg-[#fbfcfb]",
    ghost: "text-muted hover:bg-canvas hover:text-ink",
    danger: "bg-red-50 text-red-700 hover:bg-red-100"
  };
  return <button type={type} onClick={onClick} disabled={disabled} className={`${common} ${variants[variant]} ${className}`}>{children}</button>;
}

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="grid gap-1.5 text-[12px] font-semibold text-[#52625b]">{label}{children}{hint && <span className="font-normal text-muted">{hint}</span>}</label>;
}

const inputClass = "h-11 w-full rounded-xl border border-[#e4eae6] bg-white px-3.5 text-[13px] font-medium text-ink outline-none transition placeholder:font-normal placeholder:text-[#a3ada8] focus:border-brand focus:ring-4 focus:ring-brand/10";
const selectClass = `${inputClass} appearance-none`;

function NoticeBar({ notice, onClose }: { notice: Notice; onClose: () => void }) {
  return (
    <div className={`fixed right-5 top-5 z-[80] flex max-w-[calc(100vw-2.5rem)] items-start gap-3 rounded-2xl border px-4 py-3.5 shadow-soft ${notice.tone === "success" ? "border-[#cfe8dc] bg-white" : "border-red-100 bg-white"}`}>
      <div className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${notice.tone === "success" ? "bg-[#e7f6ef] text-brand" : "bg-red-50 text-red-600"}`}>
        {notice.tone === "success" ? <Check size={14} /> : <CircleHelp size={14} />}
      </div>
      <p className="max-w-sm text-[13px] leading-5 text-ink">{notice.message}</p>
      <button onClick={onClose} aria-label="Dismiss message" className="ml-1 text-muted hover:text-ink"><X size={15} /></button>
    </div>
  );
}

function AuthScreen({ onAuthenticated, onNotice }: { onAuthenticated: (session: Session) => void; onNotice: (notice: Notice) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      if (mode === "login") {
        const businessId = String(form.get("businessId") || "").trim();
        const session = await api.login(String(form.get("email")), String(form.get("password")), businessId || undefined);
        saveSession(session);
        onAuthenticated(session);
      } else {
        const password = String(form.get("password"));
        const registration = await api.register({
          legalName: String(form.get("businessName")),
          tradeName: String(form.get("businessName")),
          businessType: String(form.get("businessType")),
          countryCode: "IN",
          currencyCode: "INR",
          gstRegistrationStatus: "NOT_REGISTERED",
          ownerFullName: String(form.get("ownerName")),
          ownerEmail: String(form.get("email")),
          ownerPassword: password
        });
        const session = await api.login(String(form.get("email")), password, registration.businessId);
        saveSession(session);
        onAuthenticated(session);
        onNotice({ tone: "success", message: "Your DukaanAI workspace is ready. Welcome aboard!" });
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative grid min-h-screen overflow-hidden bg-[#f7f9f7] lg:grid-cols-[1.05fr_.95fr]">
      <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-[#dff2e9]/70 blur-3xl" />
      <div className="absolute bottom-[-10rem] left-[28%] h-96 w-96 rounded-full bg-[#e6f4ee]/80 blur-3xl" />
      <section className="relative z-10 flex min-h-[38vh] flex-col justify-between px-7 pb-7 pt-7 sm:px-12 lg:min-h-screen lg:px-[11%] lg:py-10">
        <Brand />
        <div className="max-w-xl py-10 lg:py-16">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#dcebe3] bg-white/70 px-3 py-1.5 text-[11px] font-semibold text-brand">
            <Sparkles size={13} /> A little more clarity, every day
          </div>
          <h1 className="font-display text-[40px] font-extrabold leading-[1.1] tracking-[-.055em] text-ink sm:text-[54px]">
            Make room for <span className="text-brand">better</span> business.
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-7 text-[#73817a]">
            Sales, stock, customers and cash flow — all in one calm, clear place. Get back to what you do best.
          </p>
          <div className="mt-10 hidden max-w-lg grid-cols-3 gap-3 sm:grid">
            {[["01", "Stay in sync"], ["02", "See the whole picture"], ["03", "Move with confidence"]].map(([number, text]) => (
              <div key={number} className="border-t border-[#dfe8e3] pt-3">
                <span className="text-[10px] font-bold tracking-widest text-brand">{number}</span>
                <p className="mt-2 text-[12px] font-semibold text-[#607068]">{text}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="text-[11px] font-medium text-[#98a49e]">© {new Date().getFullYear()} DukaanAI · Your business, your way.</p>
      </section>

      <section className="relative z-10 flex items-center justify-center px-5 pb-10 sm:px-8 lg:min-h-screen lg:py-10">
        <div className="w-full max-w-[430px] rounded-[26px] border border-white bg-white p-6 shadow-[0_24px_90px_rgba(27,55,45,.09)] sm:p-9">
          <div className="mb-8">
            <div className="mb-2 text-[11px] font-bold uppercase tracking-[.14em] text-brand">{mode === "login" ? "Welcome back" : "Let’s get started"}</div>
            <h2 className="font-display text-[27px] font-extrabold tracking-[-.04em] text-ink">{mode === "login" ? "Sign in to your desk" : "Create your workspace"}</h2>
            <p className="mt-2 text-[13px] leading-5 text-muted">{mode === "login" ? "Your business is right where you left it." : "A few details, then you’re ready to go."}</p>
          </div>
          <form onSubmit={submit} className="grid gap-4">
            {mode === "register" && <>
              <Field label="Your name"><input className={inputClass} name="ownerName" placeholder="e.g. Ananya Sharma" required maxLength={160} /></Field>
              <Field label="Business name"><input className={inputClass} name="businessName" placeholder="e.g. The Corner Store" required maxLength={200} /></Field>
              <Field label="Business type">
                <div className="relative"><select className={selectClass} name="businessType" defaultValue="retail"><option value="retail">Retail</option><option value="wholesale">Wholesale</option><option value="services">Services</option><option value="other">Other</option></select><ChevronDown className="pointer-events-none absolute right-3 top-3.5 text-muted" size={15} /></div>
              </Field>
            </>}
            <Field label="Email address"><input className={inputClass} type="email" name="email" autoComplete="email" placeholder="you@yourbusiness.com" required /></Field>
            {mode === "login" && <Field label="Business ID (optional)" hint="Only needed if your account has access to more than one business."><input className={inputClass} name="businessId" placeholder="Your business ID" /></Field>}
            <Field label="Password" hint={mode === "register" ? "Use at least 12 characters." : undefined}>
              <input className={inputClass} type="password" name="password" autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder="Enter your password" required minLength={mode === "register" ? 12 : 1} />
            </Field>
            {error && <div role="alert" className="rounded-xl border border-red-100 bg-red-50 px-3.5 py-3 text-[12px] leading-5 text-red-700">{error}</div>}
            <Button type="submit" disabled={busy} className="mt-1 h-12 w-full justify-center rounded-xl">
              {busy ? <LoaderCircle className="animate-spin" size={16} /> : null}
              {busy ? (mode === "login" ? "Signing you in…" : "Setting up your desk…") : mode === "login" ? "Sign in" : "Create workspace"}
              {!busy && <ArrowRight size={16} />}
            </Button>
          </form>
          <div className="mt-6 border-t border-line pt-5 text-center text-[12px] text-muted">
            {mode === "login" ? "New to DukaanAI?" : "Already have a workspace?"}{" "}
            <button onClick={() => { setError(""); setMode(mode === "login" ? "register" : "login"); }} className="font-bold text-brand hover:text-[#117958]">
              {mode === "login" ? "Create an account" : "Sign in instead"}
            </button>
          </div>
          <div className="mt-5 text-center text-[10px] text-[#a3ada8]">Connected to your business API at <span className="font-mono">{apiBaseUrl}</span></div>
        </div>
      </section>
    </main>
  );
}

function Sidebar({ page, onNavigate, onSignOut, mobile = false, close }: {
  page: PageKey; onNavigate: (key: PageKey) => void; onSignOut: () => void; mobile?: boolean; close?: () => void;
}) {
  const sections = [...new Set(navigation.map((item) => item.section))];
  return (
    <aside className={`${mobile ? "fixed inset-y-0 left-0 z-50 w-[285px] shadow-2xl" : "hidden w-[252px] shrink-0 border-r border-line bg-white lg:flex"} flex-col bg-white`}>
      <div className="flex h-[84px] items-center justify-between border-b border-line px-6">
        <Brand />
        {mobile && <button onClick={close} className="rounded-lg p-2 text-muted hover:bg-canvas"><X size={18} /></button>}
      </div>
      <div className="mx-4 mt-5 flex items-center gap-3 rounded-2xl bg-[#f7f9f8] px-3 py-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e1f3eb] text-brand"><BriefcaseBusiness size={17} /></div>
        <div className="min-w-0 flex-1"><div className="truncate text-[12px] font-bold text-ink">My business</div><div className="mt-0.5 text-[10px] font-medium text-muted">IN · INR workspace</div></div>
        <ChevronDown size={14} className="text-muted" />
      </div>
      <nav className="scrollbar-none mt-7 flex-1 overflow-y-auto px-3">
        {sections.map((section) => <div key={section} className="mb-6">
          <div className="mb-2 px-3 text-[9px] font-bold uppercase tracking-[.16em] text-[#a2aea8]">{section}</div>
          <div className="grid gap-1">
            {navigation.filter((item) => item.section === section).map((item) => {
              const Icon = item.icon;
              const selected = page === item.key;
              return <button key={item.key} onClick={() => { onNavigate(item.key); close?.(); }} className={`group flex h-10 items-center gap-3 rounded-xl px-3 text-left text-[12px] font-semibold transition ${selected ? "bg-[#eaf6f0] text-[#147c5d]" : "text-[#75827d] hover:bg-[#f7f9f8] hover:text-ink"}`}>
                <Icon size={16} strokeWidth={selected ? 2.2 : 1.8} /><span>{item.label}</span>
                {selected && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand" />}
              </button>;
            })}
          </div>
        </div>)}
      </nav>
      <div className="border-t border-line p-4">
        <div className="mb-3 rounded-2xl bg-[#f6faf8] p-3.5">
          <div className="mb-1.5 flex items-center gap-2 text-[11px] font-bold text-ink"><Sparkles size={13} className="text-brand" /> Here to help</div>
          <p className="text-[10px] leading-4 text-muted">Your business data stays in your workspace and is always at your fingertips.</p>
        </div>
        <button onClick={onSignOut} className="flex h-10 w-full items-center gap-3 rounded-xl px-3 text-[12px] font-semibold text-muted hover:bg-red-50 hover:text-red-600"><LogOut size={15} />Sign out</button>
      </div>
    </aside>
  );
}

function MetricCard({ label, value, note, icon: Icon, tone = "green" }: {
  label: string; value: string; note: string; icon: typeof Wallet; tone?: "green" | "blue" | "amber" | "rose";
}) {
  const tones = {
    green: "bg-[#e6f5ee] text-[#178260]",
    blue: "bg-[#eaf1fb] text-[#527db9]",
    amber: "bg-[#fff4df] text-[#c28a2b]",
    rose: "bg-[#fff0ed] text-[#cc7763]"
  };
  return <div className="rounded-[20px] border border-line bg-white p-5 shadow-[0_5px_20px_rgba(27,55,45,.025)]">
    <div className="flex items-start justify-between">
      <div className="text-[11px] font-semibold text-muted">{label}</div>
      <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${tones[tone]}`}><Icon size={17} /></div>
    </div>
    <div className="mt-4 font-display text-[25px] font-extrabold tracking-[-.045em] text-ink">{value}</div>
    <div className="mt-1 text-[10px] font-medium text-[#93a099]">{note}</div>
  </div>;
}

function SectionCard({ title, eyebrow, action, children, className = "" }: {
  title: string; eyebrow?: string; action?: ReactNode; children: ReactNode; className?: string;
}) {
  return <section className={`overflow-hidden rounded-[20px] border border-line bg-white ${className}`}>
    <div className="flex items-center justify-between border-b border-line px-5 py-4 sm:px-6">
      <div>{eyebrow && <div className="mb-1 text-[9px] font-bold uppercase tracking-[.14em] text-brand">{eyebrow}</div>}<h3 className="font-display text-[14px] font-extrabold tracking-[-.02em] text-ink">{title}</h3></div>
      {action}
    </div>
    {children}
  </section>;
}

function EmptyState({ title, detail, action }: { title: string; detail: string; action?: ReactNode }) {
  return <div className="flex min-h-[220px] flex-col items-center justify-center px-6 py-10 text-center">
    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef6f1] text-brand"><ClipboardList size={20} /></div>
    <h3 className="mt-4 text-[13px] font-bold text-ink">{title}</h3>
    <p className="mt-1 max-w-xs text-[11px] leading-5 text-muted">{detail}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>;
}

function Dashboard({ report, invoices, stock, onNavigate, onCreate }: {
  report: DashboardReport; invoices: Invoice[]; stock: StockItem[]; onNavigate: (page: PageKey) => void; onCreate: (kind: DialogKind) => void;
}) {
  const monthlySales = Number(report.sales?.grandTotal || 0);
  const monthPurchases = Number(report.purchases?.grandTotal || 0);
  const scale = Math.max(monthlySales, monthPurchases, 1);
  const recent = [...invoices].sort((a, b) => String(b.documentDate ?? b.invoiceDate ?? "").localeCompare(String(a.documentDate ?? a.invoiceDate ?? ""))).slice(0, 5);
  const lowStock = stock.filter((item) => Number(item.quantity) <= 5).slice(0, 4);
  return <div className="fade-in grid gap-5">
    <div className="relative overflow-hidden rounded-[22px] bg-[#173b30] px-6 py-7 text-white sm:px-8 sm:py-8">
      <div className="absolute -right-4 -top-24 h-64 w-64 rounded-full border-[40px] border-white/[.04]" />
      <div className="absolute right-28 top-24 h-36 w-36 rounded-full bg-[#4fc797]/10 blur-2xl" />
      <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
        <div className="max-w-lg"><div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.16em] text-[#96d5b9]"><span className="h-1.5 w-1.5 rounded-full bg-[#7ee0b3]" /> Your business at a glance</div>
          <h2 className="mt-3 font-display text-[25px] font-extrabold leading-tight tracking-[-.04em] sm:text-[30px]">A good day to make<br className="hidden sm:block" /> your next move.</h2>
          <p className="mt-2 text-[12px] text-[#bad0c7]">Your numbers are up to date through {shortDate(report.toDate)}.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => onCreate("sale")} variant="primary" className="bg-white text-[#173b30] hover:bg-[#edf8f2]"><Plus size={15} />New sale</Button>
          <Button onClick={() => onCreate("product")} variant="secondary" className="border-white/20 bg-white/10 text-white hover:bg-white/15"><Plus size={15} />Add product</Button>
        </div>
      </div>
    </div>

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <MetricCard label="Sales this month" value={money(monthlySales)} note={`${report.sales?.invoiceCount ?? 0} invoices · ${money(report.sales?.amountPaid)} collected`} icon={ArrowUpRight} tone="green" />
      <MetricCard label="To collect" value={money(report.receivables)} note="Outstanding from customers" icon={ArrowDownLeft} tone="blue" />
      <MetricCard label="To pay" value={money(report.payables)} note="Outstanding to suppliers" icon={CreditCard} tone="amber" />
      <MetricCard label="Stock lines in hand" value={String(report.stockLinesInStock ?? 0)} note="Products currently in stock" icon={Boxes} tone="rose" />
    </div>

    <div className="grid gap-5 xl:grid-cols-[1.45fr_1fr]">
      <SectionCard title="This month, so far" eyebrow="A clear picture">
        <div className="grid gap-6 p-5 sm:grid-cols-[1.2fr_.8fr] sm:p-6">
          <div className="flex min-h-[185px] flex-col justify-between">
            <div className="flex items-center gap-5 text-[10px] font-semibold text-muted">
              <span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-brand" />Sales</span>
              <span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-[#d9e7df]" />Purchases</span>
            </div>
            <div className="chart-grid relative mt-5 flex h-[130px] items-end justify-center gap-12 border-b border-line px-6">
              <div className="flex h-full w-[62px] items-end justify-center"><div className="w-full rounded-t-[10px] bg-brand transition-all" style={{ height: `${Math.max(7, monthlySales / scale * 100)}%` }} /></div>
              <div className="flex h-full w-[62px] items-end justify-center"><div className="w-full rounded-t-[10px] bg-[#d9e7df] transition-all" style={{ height: `${Math.max(7, monthPurchases / scale * 100)}%` }} /></div>
            </div>
            <div className="mt-2 flex justify-center gap-[62px] text-[10px] font-semibold text-muted"><span>Sales</span><span>Purchases</span></div>
          </div>
          <div className="flex flex-col justify-center gap-4 border-t border-line pt-5 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
            <div><p className="text-[10px] font-semibold text-muted">Sales booked</p><p className="mt-1 text-[19px] font-extrabold tracking-tight text-ink">{money(monthlySales)}</p></div>
            <div className="h-px bg-line" />
            <div><p className="text-[10px] font-semibold text-muted">Purchases booked</p><p className="mt-1 text-[19px] font-extrabold tracking-tight text-ink">{money(monthPurchases)}</p></div>
            <p className="text-[9px] leading-4 text-[#9aa59f]">Totals for {shortDate(report.fromDate)} – {shortDate(report.toDate)}</p>
          </div>
        </div>
      </SectionCard>
      <SectionCard title="Quick access" eyebrow="Keep things moving">
        <div className="grid gap-2 p-4">
          {[
            { label: "Create a sale", detail: "Make a customer invoice", icon: ArrowUpRight, kind: "sale" as const, color: "bg-[#e7f5ee] text-brand" },
            { label: "Add a product", detail: "Grow your catalog", icon: Package, kind: "product" as const, color: "bg-[#edf2fb] text-[#6789bd]" },
            { label: "Add a customer", detail: "Keep your contacts close", icon: Users, kind: "party" as const, color: "bg-[#fff4e0] text-[#c28a2b]" }
          ].map((item) => <button key={item.label} onClick={() => onCreate(item.kind)} className="flex items-center gap-3 rounded-xl p-2.5 text-left transition hover:bg-canvas">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${item.color}`}><item.icon size={16} /></span>
            <span className="flex-1"><span className="block text-[11px] font-bold text-ink">{item.label}</span><span className="mt-0.5 block text-[10px] text-muted">{item.detail}</span></span><ArrowRight size={14} className="text-[#b0bbb5]" />
          </button>)}
          <button onClick={() => onNavigate("reports")} className="mt-1 flex items-center gap-2 rounded-xl border border-dashed border-[#dfe8e2] p-3 text-[10px] font-bold text-brand hover:bg-[#f7fbf8]"><FileBarChart2 size={14} />Explore business reports<ArrowRight size={13} className="ml-auto" /></button>
        </div>
      </SectionCard>
    </div>

    <div className="grid gap-5 xl:grid-cols-[1.45fr_1fr]">
      <SectionCard title="Recent invoices" eyebrow="Latest activity" action={<button onClick={() => onNavigate("sales")} className="text-[10px] font-bold text-brand hover:text-[#117958]">All sales <ArrowRight className="ml-1 inline" size={12} /></button>}>
        {recent.length ? <InvoiceTable invoices={recent} kind="sales" compact /> : <EmptyState title="Your next sale starts here" detail="Create an invoice to see your recent activity right here." action={<Button onClick={() => onCreate("sale")}><Plus size={14} />Create a sale</Button>} />}
      </SectionCard>
      <SectionCard title="Stock to keep an eye on" eyebrow="Inventory pulse" action={<button onClick={() => onNavigate("inventory")} className="text-[10px] font-bold text-brand">View stock <ArrowRight className="ml-1 inline" size={12} /></button>}>
        {lowStock.length ? <div className="divide-y divide-line">{lowStock.map((item) => <div key={`${item.productId}-${item.warehouseName}`} className="flex items-center gap-3 px-5 py-3.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fff4e5] text-[#c28a2b]"><Package size={15} /></div><div className="min-w-0 flex-1"><div className="truncate text-[11px] font-bold text-ink">{item.productName}</div><div className="mt-0.5 truncate text-[9px] text-muted">{item.warehouseName}</div></div><div className="text-right"><div className="text-[12px] font-bold text-ink">{item.quantity}</div><div className="text-[9px] text-muted">on hand</div></div>
        </div>)}</div> : <EmptyState title="Stock is looking good" detail="There are no low-stock products to flag right now." />}
      </SectionCard>
    </div>
  </div>;
}

function InvoiceTable({ invoices, kind, compact = false, onPost }: { invoices: Invoice[]; kind: "sales" | "purchases"; compact?: boolean; onPost?: (invoice: Invoice) => void }) {
  return <div className="overflow-x-auto">
    <table className="w-full min-w-[590px] text-left">
      <thead><tr className="border-b border-line text-[9px] font-bold uppercase tracking-[.1em] text-[#9aa69f]"><th className="px-5 py-3 font-bold">Invoice</th><th className="px-4 py-3 font-bold">Date</th><th className="px-4 py-3 font-bold">{kind === "sales" ? "Customer" : "Supplier"}</th><th className="px-4 py-3 font-bold">Status</th><th className="px-5 py-3 text-right font-bold">Amount</th>{!compact && <th className="px-5 py-3 text-right font-bold">Action</th>}</tr></thead>
      <tbody className="divide-y divide-line">
        {invoices.map((invoice, index) => {
          const date = invoice.documentDate ?? invoice.invoiceDate ?? invoice.purchaseDate;
          const isDraft = invoice.status?.toLowerCase() === "draft";
          return <tr key={invoice.id} className="group hover:bg-[#fbfcfb]">
            <td className="px-5 py-3.5"><div className="text-[11px] font-bold text-ink">{invoice.invoiceNumber || `INV-${String(index + 1).padStart(4, "0")}`}</div><div className="mt-0.5 text-[9px] text-muted">Due {shortDate(invoice.dueDate)}</div></td>
            <td className="px-4 py-3.5 text-[10px] font-medium text-[#67756e]">{shortDate(date)}</td>
            <td className="px-4 py-3.5"><div className="flex items-center gap-2"><span className={`flex h-7 w-7 items-center justify-center rounded-lg text-[9px] font-bold ${index % 2 ? "bg-[#edf3fa] text-[#6989b6]" : "bg-[#edf6ef] text-[#348267]"}`}>{kind === "sales" ? "CU" : "SU"}</span><span className="max-w-[120px] truncate text-[10px] font-semibold text-ink">{invoice.partyName || (kind === "sales" ? "Customer" : "Supplier")}</span></div></td>
            <td className="px-4 py-3.5"><StatusPill value={invoice.status} /></td>
            <td className="px-5 py-3.5 text-right"><div className="text-[11px] font-bold text-ink">{money(invoice.grandTotal, invoice.currencyCode || "INR")}</div><div className="mt-0.5 text-[9px] text-muted">{money(invoice.amountPaid, invoice.currencyCode || "INR")} paid</div></td>
            {!compact && <td className="px-5 py-3.5 text-right">{isDraft && onPost ? <Button variant="secondary" onClick={() => onPost(invoice)} className="h-8 px-3 text-[10px]">Post invoice</Button> : <span className="text-[10px] text-muted">—</span>}</td>}
          </tr>;
        })}
      </tbody>
    </table>
  </div>;
}

function StatusPill({ value }: { value?: string }) {
  const normalized = value?.toLowerCase() ?? "unknown";
  const style = normalized === "paid" || normalized === "posted" ? "bg-[#e8f6ef] text-[#16805f]" : normalized === "draft" ? "bg-[#f1f3f2] text-[#718078]" : normalized.includes("partial") ? "bg-[#fff4e1] text-[#b77d1d]" : "bg-[#f4f2ee] text-[#887b68]";
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[9px] font-bold capitalize ${style}`}>{normalized.replaceAll("_", " ")}</span>;
}

type DialogKind = "sale" | "purchase" | "product" | "party" | "payment" | "adjustment";

function CreateDialog({ kind, onClose, onCreated, onNotice }: {
  kind: DialogKind; onClose: () => void; onCreated: () => void; onNotice: (notice: Notice) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [parties, setParties] = useState<Party[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [lookupsLoading, setLookupsLoading] = useState(kind !== "party");
  const isInvoice = kind === "sale" || kind === "purchase";
  const title = ({ sale: "Create a sale", purchase: "Create a purchase", product: "Add a product", party: "Add a contact", payment: "Record a payment", adjustment: "Adjust stock" } as const)[kind];

  useEffect(() => {
    if (kind === "party") return;
    setLookupsLoading(true);
    const tasks: Promise<unknown>[] = [];
    if (kind === "product" || isInvoice || kind === "adjustment") tasks.push(api.products().then(setProducts));
    if (kind === "product") tasks.push(api.units().then(setUnits), api.categories().then(setCategories));
    if (kind === "sale" || kind === "payment") tasks.push(api.parties("customer").then(setParties));
    if (kind === "purchase") tasks.push(api.parties("supplier").then(setParties));
    if (kind === "payment") tasks.push(api.parties().then((items) => setParties(items)));
    if (kind === "adjustment") tasks.push(api.warehouses().then(setWarehouses));
    Promise.all(tasks).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not load form options."))
      .finally(() => setLookupsLoading(false));
  }, [kind, isInvoice]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const number = (name: string) => Number(form.get(name) || 0);
    const text = (name: string) => String(form.get(name) ?? "");
    try {
      if (kind === "product") {
        await api.createProduct({
          categoryId: text("categoryId") || null, unitId: text("unitId"), sku: text("sku") || null,
          name: text("name"), productType: text("productType"), salePrice: number("salePrice"),
          purchasePrice: number("purchasePrice"), taxRate: number("taxRate")
        });
      } else if (kind === "party") {
        await api.createParty({
          partyType: text("partyType"), name: text("name"), email: text("email") || null,
          phone: text("phone") || null, openingBalance: number("openingBalance"),
          openingBalanceType: number("openingBalance") ? text("openingBalanceType") : null,
          openingBalanceDate: number("openingBalance") ? new Date().toISOString().slice(0, 10) : null
        });
      } else if (isInvoice) {
        const selectedProduct = products.find((item) => item.id === text("productId"));
        if (!selectedProduct) throw new Error("Choose a product before creating the invoice.");
        const common = {
          dueDate: text("dueDate") || null,
          lines: kind === "sale"
            ? [{ productId: selectedProduct.id, quantity: number("quantity"), discountAmount: 0 }]
            : [{ productId: selectedProduct.id, quantity: number("quantity"), unitCost: number("unitCost") }]
        };
        await api.createInvoice(kind === "sale" ? "sales" : "purchases", kind === "sale"
          ? { customerId: text("partyId"), invoiceDate: text("invoiceDate"), notes: text("notes") || null, ...common }
          : { supplierId: text("partyId"), purchaseDate: text("invoiceDate"), supplierReference: text("reference") || null, notes: text("notes") || null, ...common });
      } else if (kind === "payment") {
        await api.createPayment(text("paymentType") === "receipt" ? "receipts" : "outgoing", {
          partyId: text("partyId"), paymentDate: text("paymentDate"), amount: number("amount"),
          method: text("method"), reference: text("reference") || null, notes: text("notes") || null, allocations: []
        });
      } else if (kind === "adjustment") {
        await api.adjustStock({
          warehouseId: text("warehouseId"), productId: text("productId"),
          quantityDelta: number("quantityDelta"), reason: text("reason")
        });
      }
      onNotice({ tone: "success", message: `${title} saved successfully.` });
      onCreated();
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : `Could not ${title.toLowerCase()}.`);
    } finally {
      setBusy(false);
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const filteredParties = kind === "sale" ? parties.filter((party) => party.partyType !== "supplier") : kind === "purchase" ? parties.filter((party) => party.partyType !== "customer") : parties;

  return <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[#10231c]/35 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="max-h-[92vh] w-full max-w-[530px] overflow-y-auto rounded-t-[24px] bg-white shadow-2xl sm:rounded-[24px]">
      <div className="sticky top-0 z-10 flex items-start justify-between border-b border-line bg-white px-6 py-5">
        <div><div className="text-[9px] font-bold uppercase tracking-[.15em] text-brand">DukaanAI workspace</div><h2 className="mt-1 font-display text-[20px] font-extrabold tracking-[-.04em] text-ink">{title}</h2></div>
        <button onClick={onClose} className="rounded-lg p-2 text-muted hover:bg-canvas"><X size={17} /></button>
      </div>
      {lookupsLoading ? <div className="flex h-48 items-center justify-center gap-2 text-[12px] text-muted"><LoaderCircle className="animate-spin" size={16} />Getting things ready…</div> :
      <form onSubmit={submit} className="grid gap-4 p-6">
        {kind === "product" && <>
          <Field label="Product name"><input className={inputClass} name="name" placeholder="e.g. Organic green tea" required maxLength={200} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="SKU (optional)"><input className={inputClass} name="sku" placeholder="e.g. TEA-001" /></Field>
            <Field label="Product type"><div className="relative"><select className={selectClass} name="productType"><option value="stock">Stock item</option><option value="service">Service</option></select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-3.5 text-muted" /></div></Field>
            <Field label="Category"><div className="relative"><select className={selectClass} name="categoryId" defaultValue=""><option value="">Uncategorized</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-3.5 text-muted" /></div></Field>
            <Field label="Unit"><div className="relative"><select className={selectClass} name="unitId" required defaultValue=""><option value="" disabled>Select a unit</option>{units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name} ({unit.abbreviation})</option>)}</select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-3.5 text-muted" /></div></Field>
            <Field label="Sale price (₹)"><input className={inputClass} name="salePrice" type="number" step="0.01" min="0" defaultValue="0" required /></Field>
            <Field label="Purchase price (₹)"><input className={inputClass} name="purchasePrice" type="number" step="0.01" min="0" defaultValue="0" required /></Field>
            <Field label="Tax rate (%)"><input className={inputClass} name="taxRate" type="number" step="0.01" min="0" max="100" defaultValue="0" required /></Field>
          </div>
        </>}
        {kind === "party" && <>
          <Field label="Contact name"><input className={inputClass} name="name" placeholder="e.g. Maya’s Market" required maxLength={200} /></Field>
          <Field label="Contact type"><div className="relative"><select name="partyType" className={selectClass}><option value="customer">Customer</option><option value="supplier">Supplier</option><option value="both">Customer & supplier</option></select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-3.5 text-muted" /></div></Field>
          <div className="grid gap-4 sm:grid-cols-2"><Field label="Email address"><input className={inputClass} name="email" type="email" placeholder="hello@example.com" /></Field><Field label="Phone number"><input className={inputClass} name="phone" type="tel" placeholder="+91 98765 43210" /></Field></div>
          <div className="grid gap-4 sm:grid-cols-2"><Field label="Opening balance (₹)"><input className={inputClass} name="openingBalance" type="number" min="0" step="0.01" defaultValue="0" /></Field><Field label="Balance type"><div className="relative"><select className={selectClass} name="openingBalanceType"><option value="receivable">They owe you</option><option value="payable">You owe them</option></select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-3.5 text-muted" /></div></Field></div>
        </>}
        {isInvoice && <>
          <Field label={kind === "sale" ? "Customer" : "Supplier"}><div className="relative"><select className={selectClass} name="partyId" required defaultValue=""><option value="" disabled>Select a {kind === "sale" ? "customer" : "supplier"}</option>{filteredParties.map((party) => <option key={party.id} value={party.id}>{party.name}</option>)}</select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-3.5 text-muted" /></div>{!filteredParties.length && <span className="text-[10px] font-normal text-amber-700">Add a {kind === "sale" ? "customer" : "supplier"} before creating an invoice.</span>}</Field>
          <div className="grid gap-4 sm:grid-cols-2"><Field label={kind === "sale" ? "Invoice date" : "Purchase date"}><input className={inputClass} type="date" name="invoiceDate" defaultValue={today} required /></Field><Field label="Due date"><input className={inputClass} type="date" name="dueDate" defaultValue={today} /></Field></div>
          {kind === "purchase" && <Field label="Supplier reference"><input className={inputClass} name="reference" placeholder="Optional reference number" /></Field>}
          <div className="grid gap-4 sm:grid-cols-[1.5fr_.7fr]"><Field label="Product"><div className="relative"><select className={selectClass} name="productId" required defaultValue=""><option value="" disabled>Select a product</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name} · {money(kind === "sale" ? product.salePrice : product.purchasePrice)}</option>)}</select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-3.5 text-muted" /></div></Field><Field label="Quantity"><input className={inputClass} name="quantity" type="number" step="0.001" min="0.000001" defaultValue="1" required /></Field></div>
          {kind === "purchase" && <Field label="Unit cost (₹)"><input className={inputClass} name="unitCost" type="number" step="0.01" min="0" defaultValue={products[0]?.purchasePrice ?? 0} required /></Field>}
          <Field label="Note (optional)"><textarea className={`${inputClass} h-[76px] resize-none py-3`} name="notes" placeholder="Add a note for your records" maxLength={1000} /></Field>
        </>}
        {kind === "payment" && <>
          <Field label="Payment direction"><div className="relative"><select className={selectClass} name="paymentType"><option value="receipt">Money received</option><option value="outgoing">Money paid</option></select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-3.5 text-muted" /></div></Field>
          <Field label="Customer or supplier"><div className="relative"><select className={selectClass} name="partyId" required defaultValue=""><option value="" disabled>Select a contact</option>{parties.map((party) => <option key={party.id} value={party.id}>{party.name}</option>)}</select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-3.5 text-muted" /></div></Field>
          <div className="grid gap-4 sm:grid-cols-2"><Field label="Date"><input className={inputClass} type="date" name="paymentDate" defaultValue={today} required /></Field><Field label="Amount (₹)"><input className={inputClass} type="number" name="amount" min="0.01" step="0.01" placeholder="0.00" required /></Field></div>
          <div className="grid gap-4 sm:grid-cols-2"><Field label="Payment method"><div className="relative"><select className={selectClass} name="method"><option value="cash">Cash</option><option value="bank">Bank transfer</option><option value="upi_manual">UPI</option><option value="credit">Credit</option><option value="other">Other</option></select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-3.5 text-muted" /></div></Field><Field label="Reference (optional)"><input className={inputClass} name="reference" placeholder="Transaction ID" /></Field></div>
          <p className="rounded-xl bg-[#f5f8f6] px-3.5 py-3 text-[10px] leading-4 text-muted">This payment will be recorded as an advance. Invoice allocation can be managed from your backend workflow.</p>
        </>}
        {kind === "adjustment" && <>
          <Field label="Warehouse"><div className="relative"><select className={selectClass} name="warehouseId" required defaultValue=""><option value="" disabled>Select a warehouse</option>{warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}</select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-3.5 text-muted" /></div></Field>
          <Field label="Product"><div className="relative"><select className={selectClass} name="productId" required defaultValue=""><option value="" disabled>Select a product</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-3.5 text-muted" /></div></Field>
          <Field label="Quantity change"><input className={inputClass} name="quantityDelta" type="number" step="0.001" placeholder="Use a minus sign to reduce stock" required /></Field>
          <Field label="Reason"><textarea className={`${inputClass} h-[76px] resize-none py-3`} name="reason" placeholder="e.g. Stock count correction" required maxLength={500} /></Field>
        </>}
        {error && <div role="alert" className="rounded-xl border border-red-100 bg-red-50 px-3.5 py-3 text-[11px] leading-5 text-red-700">{error}</div>}
        {!lookupsLoading && (kind === "sale" || kind === "purchase") && (!filteredParties.length || !products.length) && <div className="rounded-xl border border-[#f2e4c7] bg-[#fffaf0] px-3.5 py-3 text-[11px] leading-5 text-[#8b6a2c]">Invoices need at least one {kind === "sale" ? "customer" : "supplier"} and one product. Add those first, then come back here.</div>}
        <div className="mt-1 flex justify-end gap-2 border-t border-line pt-4"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy || lookupsLoading || ((kind === "sale" || kind === "purchase") && (!products.length || !filteredParties.length))}>{busy && <LoaderCircle size={14} className="animate-spin" />}{busy ? "Saving…" : "Save"}</Button></div>
      </form>}
    </div>
  </div>;
}

function DataTablePage({ page, data, loading, error, search, onSearch, onCreate, onPost, onDownload }: {
  page: PageKey; data: unknown; loading: boolean; error: string; search: string; onSearch: (value: string) => void;
  onCreate: (kind: DialogKind) => void; onPost: (invoice: Invoice) => void; onDownload: () => void;
}) {
  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;
  const action = pageMeta[page].action;
  const actionKind: Partial<Record<PageKey, DialogKind>> = { sales: "sale", purchases: "purchase", products: "product", parties: "party", payments: "payment", inventory: "adjustment" };
  const searchBar = ["products", "parties"].includes(page);
  const downloadPath = ({ sales: "/api/v1/sales/invoices/pdf", purchases: "/api/v1/purchases/invoices/pdf", products: "/api/v1/products/pdf", parties: "/api/v1/parties/pdf", inventory: "/api/v1/inventory/stock/pdf", payments: "/api/v1/payments/pdf" } as Partial<Record<PageKey, string>>)[page];
  const tableAction = <div className="flex items-center gap-2">{downloadPath && <Button variant="secondary" onClick={onDownload} className="h-9 px-3"><ArrowDownToLine size={14} /><span className="hidden sm:inline">Export</span></Button>}{action && <Button onClick={() => onCreate(actionKind[page]!)} className="h-9 px-3"><Plus size={14} />{action}</Button>}</div>;
  const empty = (title: string, detail: string) => <EmptyState title={title} detail={detail} action={action && actionKind[page] ? <Button onClick={() => onCreate(actionKind[page]!)}><Plus size={14} />{action}</Button> : undefined} />;
  const q = search.trim().toLowerCase();

  return <div className="fade-in grid gap-5">
    {page !== "inventory" && page !== "payments" && <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      {searchBar ? <label className="relative block w-full max-w-[390px]"><Search size={16} className="absolute left-3.5 top-3.5 text-[#9ba7a0]" /><input className={`${inputClass} pl-10`} value={search} onChange={(event) => onSearch(event.target.value)} placeholder={page === "products" ? "Find a product by name or SKU…" : "Search your contacts…"} /></label> :
        <div className="rounded-xl border border-[#e7eee9] bg-[#fafdFB] px-4 py-3 text-[11px] text-[#748279]">{page === "sales" ? "Every invoice, ready when you need it." : "A complete view, always up to date."}</div>}
      {tableAction}
    </div>}
    {page === "sales" || page === "purchases" ? (() => {
      const invoices = data as Invoice[];
      return invoices.length ? <SectionCard title={page === "sales" ? "Sales invoices" : "Purchase invoices"} eyebrow={`${invoices.length} ${invoices.length === 1 ? "invoice" : "invoices"}`} action={tableAction}><InvoiceTable invoices={invoices} kind={page} onPost={onPost} /></SectionCard> : <SectionCard title={page === "sales" ? "Sales invoices" : "Purchase invoices"}>{empty("No invoices yet", page === "sales" ? "Create your first sale to start tracking customer orders." : "Create a purchase to keep your stock and supplier spend up to date.")}</SectionCard>;
    })() : null}
    {page === "products" ? (() => {
      const products = (data as Product[]).filter((product) => !q || `${product.name} ${product.sku ?? ""}`.toLowerCase().includes(q));
      return <SectionCard title="Product catalog" eyebrow={`${products.length} ${products.length === 1 ? "product" : "products"}`} action={<span className="hidden text-[10px] text-muted sm:inline">Prices in INR</span>}>
        {products.length ? <div className="overflow-x-auto"><table className="w-full min-w-[660px] text-left"><thead><tr className="border-b border-line text-[9px] font-bold uppercase tracking-[.1em] text-[#9aa69f]"><th className="px-5 py-3">Product</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Sale price</th><th className="px-4 py-3">Purchase price</th><th className="px-4 py-3">Tax</th><th className="px-5 py-3 text-right">Status</th></tr></thead><tbody className="divide-y divide-line">{products.map((product, index) => <tr key={product.id} className="hover:bg-[#fbfcfb]"><td className="px-5 py-3.5"><div className="flex items-center gap-3"><div className={`flex h-9 w-9 items-center justify-center rounded-xl ${index % 2 ? "bg-[#eef2fa] text-[#6d8bb7]" : "bg-[#eaf6ef] text-brand"}`}><Package size={16} /></div><div><div className="text-[11px] font-bold text-ink">{product.name}</div><div className="mt-0.5 text-[9px] text-muted">{product.sku || "No SKU"}</div></div></div></td><td className="px-4 py-3.5"><span className="rounded-full bg-canvas px-2.5 py-1 text-[9px] font-semibold capitalize text-[#718078]">{product.productType}</span></td><td className="px-4 py-3.5 text-[11px] font-bold text-ink">{money(product.salePrice)}</td><td className="px-4 py-3.5 text-[11px] text-[#67756e]">{money(product.purchasePrice)}</td><td className="px-4 py-3.5 text-[10px] text-muted">{product.taxRate}%</td><td className="px-5 py-3.5 text-right"><StatusPill value={product.active === false ? "inactive" : "active"} /></td></tr>)}</tbody></table></div> : empty(q ? "Nothing matches that search" : "Your catalog is ready for its first product", q ? "Try a different product name or SKU." : "Add a product to get started. Your existing units are available in the form.")}</SectionCard>;
    })() : null}
    {page === "parties" ? (() => {
      const parties = (data as Party[]).filter((party) => !q || `${party.name} ${party.email ?? ""} ${party.phone ?? ""}`.toLowerCase().includes(q));
      return <SectionCard title="Your contacts" eyebrow={`${parties.length} ${parties.length === 1 ? "contact" : "contacts"}`}>
        {parties.length ? <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left"><thead><tr className="border-b border-line text-[9px] font-bold uppercase tracking-[.1em] text-[#9aa69f]"><th className="px-5 py-3">Contact</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Email</th><th className="px-5 py-3 text-right">Opening balance</th></tr></thead><tbody className="divide-y divide-line">{parties.map((party, index) => <tr key={party.id} className="hover:bg-[#fbfcfb]"><td className="px-5 py-3.5"><div className="flex items-center gap-3"><div className={`flex h-9 w-9 items-center justify-center rounded-full text-[10px] font-bold ${index % 2 ? "bg-[#f1ecf8] text-[#9272ac]" : "bg-[#eaf4ef] text-[#43876b]"}`}>{initials(party.name)}</div><span className="text-[11px] font-bold text-ink">{party.name}</span></div></td><td className="px-4 py-3.5"><span className="rounded-full bg-canvas px-2.5 py-1 text-[9px] font-semibold capitalize text-[#718078]">{party.partyType.replaceAll("_", " ")}</span></td><td className="px-4 py-3.5 text-[10px] text-[#67756e]">{party.phone || "—"}</td><td className="px-4 py-3.5 text-[10px] text-[#67756e]">{party.email || "—"}</td><td className="px-5 py-3.5 text-right text-[11px] font-semibold text-ink">{money(party.openingBalance)}</td></tr>)}</tbody></table></div> : empty(q ? "No contacts found" : "Your people belong here", "Add your first customer or supplier to keep all your business relationships close.")}</SectionCard>;
    })() : null}
    {page === "inventory" ? (() => {
      const stock = data as StockItem[];
      return <><div className="flex justify-end">{tableAction}</div><div className="grid gap-3 sm:grid-cols-3"><MetricCard label="Stock lines" value={String(stock.length)} note="Across active warehouses" icon={Boxes} /><MetricCard label="Products tracked" value={String(new Set(stock.map((item) => item.productId)).size)} note="Unique stock items" icon={Package} tone="blue" /><MetricCard label="Warehouses" value={String(new Set(stock.map((item) => item.warehouseName)).size)} note="Locations with stock" icon={Store} tone="amber" /></div><SectionCard title="On hand" eyebrow="Live inventory">
        {stock.length ? <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left"><thead><tr className="border-b border-line text-[9px] font-bold uppercase tracking-[.1em] text-[#9aa69f]"><th className="px-5 py-3">Product</th><th className="px-4 py-3">SKU</th><th className="px-4 py-3">Warehouse</th><th className="px-5 py-3 text-right">Quantity</th></tr></thead><tbody className="divide-y divide-line">{stock.map((item) => <tr key={`${item.productId}-${item.warehouseName}`} className="hover:bg-[#fbfcfb]"><td className="px-5 py-3.5 text-[11px] font-bold text-ink">{item.productName}</td><td className="px-4 py-3.5 text-[10px] text-muted">{item.sku || "—"}</td><td className="px-4 py-3.5 text-[10px] text-[#67756e]">{item.warehouseName}</td><td className="px-5 py-3.5 text-right"><span className={`text-[12px] font-bold ${Number(item.quantity) <= 5 ? "text-[#be8124]" : "text-ink"}`}>{item.quantity}</span></td></tr>)}</tbody></table></div> : empty("Nothing on the shelves just yet", "Post a purchase invoice or add an inventory adjustment to see stock here.")}</SectionCard></>;
    })() : null}
    {page === "payments" ? (() => {
      const payments = data as Payment[];
      return <><div className="flex justify-end">{tableAction}</div><SectionCard title="Payment activity" eyebrow={`${payments.length} ${payments.length === 1 ? "payment" : "payments"}`}>
        {payments.length ? <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left"><thead><tr className="border-b border-line text-[9px] font-bold uppercase tracking-[.1em] text-[#9aa69f]"><th className="px-5 py-3">Payment</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Method</th><th className="px-5 py-3 text-right">Amount</th></tr></thead><tbody className="divide-y divide-line">{payments.map((payment) => <tr key={payment.id} className="hover:bg-[#fbfcfb]"><td className="px-5 py-3.5"><div className="flex items-center gap-2"><span className={`flex h-7 w-7 items-center justify-center rounded-lg ${payment.type?.toLowerCase().includes("receipt") ? "bg-[#e8f5ee] text-brand" : "bg-[#fff3e1] text-[#c28a2b]"}`}>{payment.type?.toLowerCase().includes("receipt") ? <ArrowDownLeft size={14} /> : <ArrowUpRight size={14} />}</span><span className="text-[10px] font-bold capitalize text-ink">{payment.type}</span></div></td><td className="px-4 py-3.5 text-[10px] text-[#67756e]">{shortDate(payment.paymentDate)}</td><td className="px-4 py-3.5 text-[10px] font-semibold text-ink">{payment.partyName}</td><td className="px-4 py-3.5 text-[10px] capitalize text-muted">{payment.method?.replaceAll("_", " ")}</td><td className="px-5 py-3.5 text-right text-[11px] font-bold text-ink">{money(payment.amount, payment.currencyCode || "INR")}</td></tr>)}</tbody></table></div> : empty("No payments to show", "Record money received from a customer or paid to a supplier.")}</SectionCard></>;
    })() : null}
  </div>;
}

function ReportsPage({ dashboard, sales, purchases, receivables, payables, onDownload }: {
  dashboard: DashboardReport; sales: Record<string, number>; purchases: Record<string, number>;
  receivables: Array<{ partyId: string; partyName: string; invoiceCount: number; outstanding: number }>;
  payables: Array<{ partyId: string; partyName: string; invoiceCount: number; outstanding: number }>;
  onDownload: (path: string, name: string) => void;
}) {
  const reportCards = [
    { title: "Sales report", caption: "Invoices, collected and outstanding", amount: sales.grandTotal, path: "/api/v1/reports/sales/pdf", color: "bg-[#e7f5ee] text-brand", icon: ArrowUpRight },
    { title: "Purchase report", caption: "Supplier spend and balances", amount: purchases.grandTotal, path: "/api/v1/reports/purchases/pdf", color: "bg-[#fff4e1] text-[#bd852d]", icon: ShoppingBag },
    { title: "Receivables", caption: "Open balances from customers", amount: dashboard.receivables, path: "/api/v1/reports/receivables/pdf", color: "bg-[#edf2fb] text-[#6686b6]", icon: ArrowDownLeft },
    { title: "Payables", caption: "Open balances to suppliers", amount: dashboard.payables, path: "/api/v1/reports/payables/pdf", color: "bg-[#f5edf8] text-[#9272ac]", icon: CreditCard }
  ];
  return <div className="fade-in grid gap-5">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{reportCards.map((card) => <div key={card.title} className="rounded-[19px] border border-line bg-white p-5">
      <div className="flex items-start justify-between"><div className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.color}`}><card.icon size={17} /></div><button onClick={() => onDownload(card.path, `${card.title.toLowerCase().replaceAll(" ", "-")}.pdf`)} aria-label={`Download ${card.title}`} className="rounded-lg p-2 text-muted hover:bg-canvas hover:text-ink"><ArrowDownToLine size={15} /></button></div>
      <div className="mt-5 text-[12px] font-bold text-ink">{card.title}</div><div className="mt-1 text-[10px] text-muted">{card.caption}</div><div className="mt-4 font-display text-[22px] font-extrabold tracking-tight text-ink">{money(card.amount)}</div>
    </div>)}</div>
    <div className="grid gap-5 xl:grid-cols-2">
      {[{ title: "Customers to follow up", data: receivables, path: "/api/v1/reports/receivables/pdf" }, { title: "Supplier balances", data: payables, path: "/api/v1/reports/payables/pdf" }].map((section) => <SectionCard key={section.title} title={section.title} eyebrow="Outstanding balances" action={<button onClick={() => onDownload(section.path, `${section.title.toLowerCase().replaceAll(" ", "-")}.pdf`)} className="inline-flex items-center gap-1 text-[10px] font-bold text-brand"><ArrowDownToLine size={13} />Export</button>}>
        {section.data.length ? <div className="divide-y divide-line">{section.data.slice(0, 6).map((item) => <div key={item.partyId} className="flex items-center gap-3 px-5 py-3.5"><div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eff5f1] text-[9px] font-bold text-brand">{initials(item.partyName)}</div><div className="min-w-0 flex-1"><div className="truncate text-[11px] font-bold text-ink">{item.partyName}</div><div className="mt-0.5 text-[9px] text-muted">{item.invoiceCount} open {item.invoiceCount === 1 ? "invoice" : "invoices"}</div></div><div className="text-[11px] font-bold text-ink">{money(item.outstanding)}</div></div>)}</div> : <EmptyState title="All caught up" detail="No outstanding balances to follow up right now." />}
      </SectionCard>)}
    </div>
    <div className="rounded-[18px] border border-[#e3ece6] bg-[#f9fcfa] px-5 py-4 text-[10px] leading-5 text-[#819087]">Report totals follow the current calendar month by default. Downloaded PDFs are generated by your DukaanAI backend and use the same authenticated session.</div>
  </div>;
}

function LoadingState() {
  return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((item) => <div key={item} className="h-36 animate-pulse rounded-[20px] border border-line bg-white p-5"><div className="h-3 w-24 rounded bg-[#eef2ef]" /><div className="mt-8 h-6 w-32 rounded bg-[#eef2ef]" /><div className="mt-3 h-2.5 w-40 rounded bg-[#f3f5f4]" /></div>)}</div>;
}

function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <div className="rounded-[20px] border border-red-100 bg-white px-6 py-12 text-center"><div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-red-50 text-red-600"><Activity size={18} /></div><h3 className="mt-4 text-[13px] font-bold text-ink">We couldn’t load this just now</h3><p className="mx-auto mt-2 max-w-lg text-[11px] leading-5 text-muted">{message}</p>{onRetry && <Button variant="secondary" onClick={onRetry} className="mt-4"><Activity size={13} />Try again</Button>}</div>;
}

function App() {
  const [session, setSession] = useState<Session | null>(() => readSession());
  const [page, setPage] = useState<PageKey>("overview");
  const [data, setData] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<DialogKind | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [reports, setReports] = useState<{ sales: Record<string, number>; purchases: Record<string, number>; receivables: Array<{ partyId: string; partyName: string; invoiceCount: number; outstanding: number }>; payables: Array<{ partyId: string; partyName: string; invoiceCount: number; outstanding: number }> } | null>(null);

  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true);
    setError("");
    const load = async () => {
      try {
        if (page === "overview") {
          const [dashboard, sales, purchases, stock, parties] = await Promise.all([api.dashboard(), api.invoices("sales"), api.invoices("purchases"), api.stock(), api.parties()]);
          const names = new Map(parties.map((party) => [party.id, party.name]));
          if (active) setData({ dashboard, invoices: sales.map((invoice) => ({ ...invoice, partyName: names.get(invoice.partyId) })), stock });
        } else if (page === "sales" || page === "purchases") {
          const [invoices, parties] = await Promise.all([api.invoices(page), api.parties()]);
          const names = new Map(parties.map((party) => [party.id, party.name]));
          if (active) setData(invoices.map((invoice) => ({ ...invoice, partyName: names.get(invoice.partyId) })));
        } else if (page === "products") {
          const products = await api.products();
          if (active) setData(products);
        } else if (page === "parties") {
          const parties = await api.parties();
          if (active) setData(parties);
        } else if (page === "inventory") {
          const stock = await api.stock();
          if (active) setData(stock);
        } else if (page === "payments") {
          const payments = await api.payments();
          if (active) setData(payments);
        } else {
          const [dashboard, sales, purchases, receivables, payables] = await Promise.all([
            api.dashboard(), api.salesReport(), api.purchasesReport(), api.receivables(), api.payables()
          ]);
          if (active) { setData(dashboard); setReports({ sales, purchases, receivables, payables }); }
        }
      } catch (reason) {
        if (active) {
          if (reason instanceof ApiError && reason.status === 401) {
            clearSession();
            setSession(null);
          } else setError(reason instanceof Error ? reason.message : "An unexpected error occurred.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [page, refresh, session]);

  function navigate(next: PageKey) { setPage(next); setSearch(""); }
  function created() { setRefresh((value) => value + 1); }

  async function download(path: string, filename: string) {
    try { await api.downloadPdf(path, filename); }
    catch (reason) { setNotice({ tone: "error", message: reason instanceof Error ? reason.message : "Could not download that report." }); }
  }

  async function postInvoice(invoice: Invoice) {
    const kind = page === "purchases" ? "purchases" : "sales";
    try {
      await api.postInvoice(kind, invoice.id);
      setNotice({ tone: "success", message: `${invoice.invoiceNumber || "Invoice"} posted. Stock and balances have been updated.` });
      created();
    } catch (reason) { setNotice({ tone: "error", message: reason instanceof Error ? reason.message : "Could not post invoice." }); }
  }

  async function signOut() {
    try { await api.logout(); }
    catch (reason) { setNotice({ tone: "error", message: reason instanceof Error ? reason.message : "The backend could not confirm sign out." }); }
    finally { clearSession(); setSession(null); setPage("overview"); }
  }

  if (!session) return <>{notice && <NoticeBar notice={notice} onClose={() => setNotice(null)} />}<AuthScreen onAuthenticated={setSession} onNotice={setNotice} /></>;

  const meta = pageMeta[page];
  const dashboardData = data as { dashboard: DashboardReport; invoices: Invoice[]; stock: StockItem[] } | null;
  const reportData = data as DashboardReport | null;

  return <div className="min-h-screen bg-canvas text-ink">
    {notice && <NoticeBar notice={notice} onClose={() => setNotice(null)} />}
    {mobileMenu && <><div className="fixed inset-0 z-40 bg-[#10231c]/35 lg:hidden" onClick={() => setMobileMenu(false)} /><Sidebar mobile page={page} onNavigate={navigate} onSignOut={() => void signOut()} close={() => setMobileMenu(false)} /></>}
    <div className="flex min-h-screen">
      <Sidebar page={page} onNavigate={navigate} onSignOut={() => void signOut()} />
      <main className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between border-b border-line bg-[#f8faf8]/90 px-4 backdrop-blur-xl sm:px-7 lg:px-9">
          <div className="flex min-w-0 items-center gap-3">
            <button onClick={() => setMobileMenu(true)} className="rounded-lg p-2 text-muted hover:bg-white lg:hidden" aria-label="Open menu"><Menu size={19} /></button>
            <div className="min-w-0"><div className="font-display truncate text-[14px] font-extrabold tracking-[-.03em] text-ink sm:text-[16px]">{meta.title}</div><div className="mt-0.5 hidden text-[10px] text-muted sm:block">{meta.description}</div></div>
          </div>
          <div className="flex items-center gap-3 sm:gap-4">
            <span className="hidden items-center gap-1.5 rounded-full border border-[#dfe8e2] bg-white px-2.5 py-1.5 text-[9px] font-semibold text-[#7b8981] sm:inline-flex"><span className="h-1.5 w-1.5 rounded-full bg-brand" />Session active</span>
            <button onClick={() => setNotice({ tone: "success", message: `API requests are configured for ${apiBaseUrl}.` })} aria-label="API configuration" className="rounded-xl p-2 text-muted hover:bg-white sm:hidden"><Activity size={16} /></button>
            <div className="h-7 w-px bg-[#e4eae6]" />
            <button onClick={() => setNotice({ tone: "success", message: `Signed in to business ${session.businessId.slice(0, 8)}… with ${session.role} access.` })} className="flex items-center gap-2.5 text-left">
              <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-[#dceee4] text-[10px] font-bold text-[#267454] shadow-sm">{initials(session.role || "Owner")}</div>
              <div className="hidden sm:block"><div className="text-[10px] font-bold text-ink">My business</div><div className="mt-0.5 text-[9px] capitalize text-muted">{session.role || "Owner"}</div></div>
              <ChevronDown size={13} className="hidden text-muted sm:block" />
            </button>
          </div>
        </header>
        <div className="mx-auto max-w-[1450px] px-4 pb-10 pt-6 sm:px-7 sm:pt-8 lg:px-9">
          {loading && <LoadingState />}
          {!loading && error && <ErrorState message={error} onRetry={() => setRefresh((value) => value + 1)} />}
          {!loading && !error && page === "overview" && dashboardData && <Dashboard report={dashboardData.dashboard} invoices={dashboardData.invoices} stock={dashboardData.stock} onNavigate={navigate} onCreate={setDialog} />}
          {!loading && !error && page === "reports" && reportData && reports && <ReportsPage dashboard={reportData} {...reports} onDownload={(path, name) => void download(path, name)} />}
          {!loading && !error && page !== "overview" && page !== "reports" && <DataTablePage
            page={page}
            data={data}
            loading={false}
            error=""
            search={search}
            onSearch={setSearch}
            onCreate={setDialog}
            onPost={(invoice) => void postInvoice(invoice)}
            onDownload={() => {
              const paths: Partial<Record<PageKey, [string, string]>> = {
                sales: ["/api/v1/sales/invoices/pdf", "sales-invoices.pdf"],
                purchases: ["/api/v1/purchases/invoices/pdf", "purchase-invoices.pdf"],
                products: ["/api/v1/products/pdf", "products.pdf"],
                parties: ["/api/v1/parties/pdf", "contacts.pdf"],
                inventory: ["/api/v1/inventory/stock/pdf", "inventory.pdf"],
                payments: ["/api/v1/payments/pdf", "payments.pdf"]
              };
              const item = paths[page];
              if (item) void download(...item);
            }}
          />}
          <footer className="mt-10 flex flex-col gap-2 border-t border-[#e7ece9] pt-5 text-[9px] font-medium text-[#9aa69f] sm:flex-row sm:items-center sm:justify-between">
            <span>Made for the people behind the business.</span><span>DukaanAI Desk <span className="mx-1.5">·</span> Your data lives in your DukaanAI backend.</span>
          </footer>
        </div>
      </main>
    </div>
    {dialog && <CreateDialog key={dialog} kind={dialog} onClose={() => setDialog(null)} onCreated={created} onNotice={setNotice} />}
  </div>;
}

export default App;
