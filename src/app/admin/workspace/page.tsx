"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

const modules = [
  ["employees", "Employees"], ["departments", "Departments"], ["roles", "Roles & qualifications"],
  ["tickets", "Support tickets"], ["refunds", "Refund requests"], ["tasks", "Tasks"], ["audit", "Audit log"], ["logins", "Login history"],
] as const;
type Module = (typeof modules)[number][0];
type Row = Record<string, unknown> & { id: string };
const getText = (row: Row, key: string) => typeof row[key] === "string" ? row[key] as string : "";
const pretty = (value: unknown) => value instanceof Date ? value.toLocaleString() : typeof value === "string" && value ? value.replaceAll("_", " ") : "—";

export default function AdminWorkspacePage() {
  const router = useRouter();
  const [module, setModule] = useState<Module>("employees");
  const [permissions, setPermissions] = useState<string[] | null>(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [isEmployee, setIsEmployee] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState<Record<string, string>>({});
  const [ticketNotes, setTicketNotes] = useState<Record<string, string>>({});
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});

  const load = useCallback(async (activeModule: Module, nextCursor?: string | null) => {
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams({ resource: activeModule, limit: "25" });
      if (nextCursor) params.set("cursor", nextCursor);
      const response = await fetch(`/api/admin/workspace?${params}`, { cache: "no-store" });
      const data = await response.json() as { rows?: Row[]; totalCount?: number; nextCursor?: string | null; error?: string };
      if (response.status === 401 || response.status === 403) { router.replace("/login"); return; }
      if (!response.ok) throw new Error(data.error || "Unable to load records.");
      setRows((current) => nextCursor ? [...current, ...(data.rows || [])] : data.rows || []);
      setTotal(data.totalCount || 0); setCursor(data.nextCursor || null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to load records."); }
    finally { setLoading(false); }
  }, [router]);

  useEffect(() => {
    let active = true;
    void fetch("/api/me", { cache: "no-store" }).then(async (response) => {
      const data = await response.json() as { authenticated?: boolean; user?: { role?: string; employee?: { role?: { permissions?: unknown } | null } | null } };
      if (!active) return;
      if (!response.ok || !data.authenticated) { router.replace("/login"); return; }
      setIsSuperAdmin(data.user?.role === "SUPER_ADMIN");
      setIsEmployee(data.user?.role === "EMPLOYEE");
      const grants = data.user?.employee?.role?.permissions;
      setPermissions(Array.isArray(grants) ? grants.filter((value): value is string => typeof value === "string") : []);
    }).catch(() => { if (active) router.replace("/login"); });
    return () => { active = false; };
  }, [router]);

  const visibleModules = useMemo(() => modules.filter(([id]) => isSuperAdmin || permissions?.includes(`${id}.view`) || permissions?.includes("*")), [isSuperAdmin, permissions]);
  const moduleAllows = (capability: string) => isSuperAdmin || permissions?.includes(`${module}.${capability}`) || permissions?.includes("*");
  useEffect(() => {
    if (permissions === null) return;
    if (visibleModules.some(([id]) => id === module)) { setRows([]); setCursor(null); setMessage(""); void load(module); return; }
    const first = visibleModules[0]?.[0];
    if (first) setModule(first);
    else { setRows([]); setLoading(false); setError("Your account has not been given access to any Super Admin modules yet."); }
  }, [module, load, permissions, isSuperAdmin, visibleModules]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setMessage("");
    const resource = ({ departments: "department", roles: "role", employees: "employee", tickets: "ticket", refunds: "refund", tasks: "task" } as Partial<Record<Module, string>>)[module];
    if (!resource || !moduleAllows("add")) { setSaving(false); setError("You do not have permission to add records in this module."); return; }
    const body: Record<string, unknown> = { ...form, resource };
    if (module === "roles") body.permissions = form.permissions.split(",").map((value) => value.trim()).filter(Boolean);
    if (module === "employees" || module === "tasks" || module === "refunds") {
      if (form.experienceYears) body.experienceYears = Number(form.experienceYears);
      if (form.salaryAmount) body.salaryAmount = Number(form.salaryAmount);
      if (form.amount) body.amount = Number(form.amount);
    }
    try {
      const response = await fetch("/api/admin/workspace", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Unable to save this record.");
      setForm({}); setMessage("Saved successfully."); await load(module);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save this record."); }
    finally { setSaving(false); }
  }

  async function update(row: Row, resource: string, values: Record<string, unknown>) {
    setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/workspace", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: row.id, resource, ...values }) });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Unable to update the record.");
      setMessage("Updated successfully."); await load(module);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to update the record."); }
  }

  async function logoutAllDevices() {
    const response = await fetch("/api/employee/sessions", { method: "POST" });
    if (response.ok) router.replace("/login");
    else setError("Unable to sign out your other devices right now.");
  }

  async function addTicketNote(ticketId: string) {
    const body = ticketNotes[ticketId]?.trim();
    if (!body) return;
    setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/workspace", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ resource: "ticketComment", ticketId, body }) });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Unable to add internal note.");
      setTicketNotes((current) => ({ ...current, [ticketId]: "" }));
      setMessage("Internal note added."); await load(module);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to add internal note."); }
  }

  async function replyToCustomer(ticketId: string) {
    const body = ticketReplies[ticketId]?.trim();
    if (!body) return;
    setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/workspace", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ resource: "ticketReply", ticketId, body }) });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Unable to send the reply.");
      setTicketReplies((current) => ({ ...current, [ticketId]: "" }));
      setMessage("Reply sent to customer."); await load(module);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to send the reply."); }
  }

  const field = (name: string, label: string, type = "text", required = false) => <label key={name} className="grid gap-1.5 text-sm font-semibold text-slate-700">{label}<input required={required} type={type} value={form[name] || ""} onChange={(event) => setForm((current) => ({ ...current, [name]: event.target.value }))} className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-orange-600" /></label>;
  const select = (name: string, label: string, options: string[]) => <label key={name} className="grid gap-1.5 text-sm font-semibold text-slate-700">{label}<select value={form[name] || options[0]} onChange={(event) => setForm((current) => ({ ...current, [name]: event.target.value }))} className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-normal">{options.map((option) => <option key={option} value={option}>{option.replaceAll("_", " ")}</option>)}</select></label>;

  return <main className="min-h-screen bg-orange-50/40 px-4 py-6 sm:px-8">
    <div className="mx-auto max-w-7xl">
      <a href="/admin" className="text-sm font-bold text-orange-700">← Super Admin dashboard</a>
      <header className="mt-5 rounded-3xl bg-gradient-to-r from-orange-600 to-red-500 px-6 py-7 text-white sm:px-9"><p className="text-xs font-bold uppercase tracking-[.2em] text-orange-100">Company operations</p><h1 className="mt-2 text-3xl font-black">Admin workspace</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">Manage team records, support, refund approvals and operational tasks. Lists load on demand and are paginated.</p></header>
      {isEmployee && <button type="button" onClick={() => void logoutAllDevices()} className="mt-3 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-800">Sign out on all devices</button>}
      <nav aria-label="Admin modules" className="mt-5 flex gap-2 overflow-x-auto pb-2">{visibleModules.map(([id, label]) => <button key={id} type="button" onClick={() => setModule(id)} className={`shrink-0 rounded-full px-4 py-2.5 text-sm font-bold ${module === id ? "bg-orange-600 text-white" : "border border-slate-300 bg-white text-slate-700"}`}>{label}</button>)}</nav>
      {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">{error}</p>}{message && <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{message}</p>}
      {module !== "audit" && module !== "logins" && moduleAllows("add") && <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><h2 className="text-lg font-extrabold">Add {modules.find(([id]) => id === module)?.[1].replace(/s$/, "")}</h2><p className="mt-1 text-sm text-slate-500">Required fields are validated before saving.</p>
        <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {module === "departments" && <>{field("name", "Department name", "text", true)}{field("description", "Description")}</>}
          {module === "roles" && <>{field("name", "Role / designation", "text", true)}{field("description", "Description")}{field("departmentId", "Department ID (optional)")}{field("permissions", "Permissions (comma separated)")}{field("qualificationRequirements", "Qualification notes")}</>}
          {module === "employees" && <>{field("name", "Employee name", "text", true)}{field("email", "Email", "email", true)}{field("employeeCode", "Employee ID (optional)")}{field("phone", "Mobile")}{field("departmentId", "Department ID (optional)")}{field("roleId", "Role ID (optional)")}{field("city", "City")}{field("area", "Area")}{field("education", "Education")}{field("experienceYears", "Experience (years)", "number")}{field("salaryAmount", "Salary (restricted)", "number")}{select("employmentType", "Employment type", ["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN"])}{select("status", "Employee status", ["APPLICANT", "SELECTED", "ACTIVE", "ON_LEAVE", "SUSPENDED", "RESIGNED", "TERMINATED", "INACTIVE"])}</>}
          {module === "tickets" && <>{field("subject", "Subject", "text", true)}{field("category", "Category", "text", true)}{field("description", "Issue details", "text", true)}{field("orderId", "Order ID (optional)")}{field("customerId", "Customer ID (optional)")}{field("companyId", "Business ID (optional)")}{field("assignedEmployeeId", "Assigned employee ID (optional)")}{select("priority", "Priority", ["LOW", "NORMAL", "HIGH", "URGENT"])}</>}
          {module === "refunds" && <>{field("orderId", "Order ID", "text", true)}{field("amount", "Refund amount (₹)", "number", true)}{field("reason", "Reason", "text", true)}</>}
          {module === "tasks" && <>{field("title", "Task title", "text", true)}{field("description", "Description")}{field("assigneeId", "Assigned employee ID")}{field("dueAt", "Deadline", "datetime-local")}{select("priority", "Priority", ["LOW", "NORMAL", "HIGH", "URGENT"])}</>}
          {module === "roles" && <p className="text-xs text-slate-500 sm:col-span-2 lg:col-span-3">Qualification notes can be entered as JSON to configure mandatory or preferred requirements. Role permissions are recorded for future employee access controls.</p>}
          <button disabled={saving} className="min-h-11 rounded-xl bg-gradient-to-r from-orange-600 to-red-500 px-5 text-sm font-extrabold text-white disabled:opacity-60">{saving ? "Saving…" : "Save record"}</button>
        </form>
      </section>}
      <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-extrabold">{modules.find(([id]) => id === module)?.[1]}</h2><p className="mt-1 text-sm text-slate-500">{total.toLocaleString()} records</p></div><button type="button" onClick={() => void load(module)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold">Refresh</button></div>
        {loading && <p className="py-8 text-center text-sm text-slate-500">Loading records…</p>}{!loading && !rows.length && <p className="py-8 text-center text-sm text-slate-500">No records yet.</p>}
        <div className="mt-4 grid gap-3">{rows.map((row) => <article key={row.id} className="rounded-xl border border-slate-200 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words font-extrabold text-slate-900">{getText(row, "name") || getText(row, "title") || getText(row, "subject") || getText(row, "ticketNumber") || getText(row, "reference") || getText(row, "employeeCode") || getText(row, "action") || row.id}</h3><div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">{Object.entries(row).filter(([key, value]) => !["id", "name", "title", "subject", "ticketNumber", "reference", "employeeCode", "beforeValue", "afterValue", "comments", "order", "requester", "approver", "actor", "department", "role", "manager", "assignee", "user", "createdAt", "updatedAt"].includes(key) && (typeof value === "string" || typeof value === "number" || typeof value === "boolean")).slice(0, 5).map(([key, value]) => <span key={key}><b>{key.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)}:</b> {pretty(value)}</span>)}{row.department != null && <span><b>Department:</b> {pretty((row.department as Row).name)}</span>}{row.role != null && <span><b>Role:</b> {pretty((row.role as Row).name)}</span>}{row.assignee != null && <span><b>Assigned:</b> {pretty((row.assignee as Row).name)}</span>}{row.order != null && <span><b>Order:</b> {pretty((row.order as Row).orderNumber)}</span>}{row.actor != null && <span><b>By:</b> {pretty((row.actor as Row).name)}</span>}{row.user != null && <span><b>Employee:</b> {pretty((row.user as Row).name)}{(row.user as Row).employeeProfile != null && ` (${pretty(((row.user as Row).employeeProfile as Row).employeeCode)})`}</span>}</div>{module === "tickets" && <div className="mt-2">{(row.comments as Row[] | undefined)?.map((comment) => <p key={comment.id} className="mt-1 text-xs text-slate-500">{comment.isInternal === true && <b>Internal note · </b>}{pretty(comment.body)} · {pretty(comment.author && (comment.author as Row).name)}</p>)}</div>}</div>
          <div className="flex flex-wrap gap-2">{module === "employees" && moduleAllows("edit") && <select aria-label="Employee status" defaultValue={getText(row, "status")} onChange={(event) => void update(row, "employee", { status: event.target.value })} className="rounded-lg border border-slate-300 px-2 py-2 text-xs font-bold">{["APPLICANT", "SELECTED", "ACTIVE", "ON_LEAVE", "SUSPENDED", "RESIGNED", "TERMINATED", "INACTIVE"].map((s) => <option key={s}>{s}</option>)}</select>}{module === "tickets" && moduleAllows("edit") && <select aria-label="Ticket status" defaultValue={getText(row, "status")} onChange={(event) => void update(row, "ticket", { status: event.target.value })} className="rounded-lg border border-slate-300 px-2 py-2 text-xs font-bold">{["OPEN", "IN_PROGRESS", "WAITING", "ESCALATED", "RESOLVED", "CLOSED"].map((s) => <option key={s}>{s}</option>)}</select>}{module === "tasks" && moduleAllows("edit") && <select aria-label="Task status" defaultValue={getText(row, "status")} onChange={(event) => void update(row, "task", { status: event.target.value })} className="rounded-lg border border-slate-300 px-2 py-2 text-xs font-bold">{["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"].map((s) => <option key={s}>{s}</option>)}</select>}{module === "refunds" && getText(row, "status") === "REQUESTED" && <>{moduleAllows("approve") && <button type="button" onClick={() => void update(row, "refund", { status: "APPROVED" })} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-extrabold text-white">Approve & send refund</button>}{moduleAllows("reject") && <button type="button" onClick={() => void update(row, "refund", { status: "REJECTED", reason: "Rejected by Super Admin" })} className="rounded-lg border border-red-300 px-3 py-2 text-xs font-extrabold text-red-700">Reject</button>}</>}{module === "refunds" && getText(row, "status") === "PROCESSING" && moduleAllows("view") && <button type="button" onClick={() => void update(row, "refund", { status: "REFRESH" })} className="rounded-lg border border-indigo-300 px-3 py-2 text-xs font-extrabold text-indigo-700">Check Cashfree status</button>}{(module === "roles" || module === "departments") && moduleAllows("manage") && <button type="button" onClick={() => void update(row, module === "roles" ? "role" : "department", { isActive: row.isActive !== true })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-extrabold">{row.isActive ? "Deactivate" : "Activate"}</button>}{module === "tickets" && moduleAllows("edit") && <div className="grid w-full gap-2">{row.source === "CUSTOMER" && !["RESOLVED", "CLOSED"].includes(getText(row, "status")) && <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); void replyToCustomer(row.id); }}><input aria-label="Reply to customer" value={ticketReplies[row.id] || ""} onChange={(event) => setTicketReplies((current) => ({ ...current, [row.id]: event.target.value }))} placeholder="Write a customer-visible reply" maxLength={4000} className="min-w-0 flex-1 rounded-lg border border-emerald-200 px-3 py-2 text-sm"/><button className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white">Reply</button></form>}<form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); void addTicketNote(row.id); }}><input aria-label="Internal note" value={ticketNotes[row.id] || ""} onChange={(event) => setTicketNotes((current) => ({ ...current, [row.id]: event.target.value }))} placeholder="Add internal note" maxLength={4000} className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"/><button className="rounded-lg bg-slate-800 px-3 py-2 text-xs font-bold text-white">Add internal note</button></form></div>}</div></div></article>)}</div>
        {cursor && !loading && <button type="button" onClick={() => void load(module, cursor)} className="mt-4 min-h-11 rounded-xl border border-slate-300 px-5 text-sm font-bold">Load more</button>}
        {module === "refunds" && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">Approval sends the refund request to Cashfree for eligible online payments. The status shown here comes from Cashfree; a request is never marked successful without its gateway confirmation. A second Super Admin must approve it.</p>}
      </section>
    </div>
  </main>;
}
