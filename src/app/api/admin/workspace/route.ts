import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import bcrypt from "bcryptjs";
import { isPasswordResetEmailConfigured, sendPasswordResetEmail } from "@/lib/password-reset-email";
import { fetchCashfreeRefund, initiateCashfreeRefund } from "@/lib/cashfree";
import { hasAdminPermission } from "@/lib/admin-permissions";

const pageSize = 25;
const resources = ["employees", "departments", "roles", "tickets", "refunds", "tasks", "audit", "logins"] as const;
type Resource = (typeof resources)[number];

function isResource(value: string | null): value is Resource {
  return !!value && resources.includes(value as Resource);
}

function text(value: unknown, max = 500) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function auditJson(value: unknown) {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

async function hashResetToken(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function GET(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Please login first." }, { status: 401 });

  const url = new URL(request.url);
  const resource = url.searchParams.get("resource");
  if (!isResource(resource)) return NextResponse.json({ error: "Choose a valid admin module." }, { status: 400 });
  if (!hasAdminPermission(actor, resource, "view")) return NextResponse.json({ error: "You do not have permission to view this module." }, { status: 403 });
  const cursor = text(url.searchParams.get("cursor"), 100);
  const take = Math.min(50, Math.max(1, Number(url.searchParams.get("limit")) || pageSize));
  const started = performance.now();

  try {
    let rows: Array<{ id: string }>;
    let totalCount: number;
    switch (resource) {
      case "employees": {
        const where = { ...(url.searchParams.get("status") ? { status: text(url.searchParams.get("status"), 30) } : {}) };
        [rows, totalCount] = await Promise.all([
          prisma.employee.findMany({ where, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}), take: take + 1, orderBy: [{ createdAt: "desc" }, { id: "desc" }], include: { department: { select: { id: true, name: true } }, role: { select: { id: true, name: true } }, manager: { select: { id: true, name: true, employeeCode: true } } } }),
          prisma.employee.count({ where }),
        ]); break;
      }
      case "departments":
        [rows, totalCount] = await Promise.all([prisma.department.findMany({ ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}), take: take + 1, orderBy: [{ name: "asc" }, { id: "asc" }], include: { _count: { select: { employees: true, roles: true } } } }), prisma.department.count()]); break;
      case "roles":
        [rows, totalCount] = await Promise.all([prisma.adminRole.findMany({ ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}), take: take + 1, orderBy: [{ name: "asc" }, { id: "asc" }], include: { department: { select: { id: true, name: true } }, _count: { select: { employees: true } } } }), prisma.adminRole.count()]); break;
      case "tickets": {
        const where = { ...(url.searchParams.get("status") ? { status: text(url.searchParams.get("status"), 30) } : {}) };
        [rows, totalCount] = await Promise.all([prisma.supportTicket.findMany({ where, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}), take: take + 1, orderBy: [{ createdAt: "desc" }, { id: "desc" }], include: { order: { select: { id: true, orderNumber: true, status: true } }, company: { select: { id: true, name: true } }, assignedEmployee: { select: { id: true, name: true, employeeCode: true } }, comments: { take: 5, orderBy: { createdAt: "desc" }, select: { id: true, body: true, isInternal: true, createdAt: true, author: { select: { name: true } } } } } }), prisma.supportTicket.count({ where })]); break;
      }
      case "refunds":
        [rows, totalCount] = await Promise.all([prisma.refundRequest.findMany({ ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}), take: take + 1, orderBy: [{ requestedAt: "desc" }, { id: "desc" }], include: { order: { select: { id: true, orderNumber: true, total: true, payment: { select: { amount: true, method: true, status: true, gatewayOrderId: true } } } }, requester: { select: { id: true, name: true } }, approver: { select: { id: true, name: true } } } }), prisma.refundRequest.count()]); break;
      case "tasks": {
        const where = { ...(url.searchParams.get("status") ? { status: text(url.searchParams.get("status"), 30) } : {}) };
        [rows, totalCount] = await Promise.all([prisma.adminTask.findMany({ where, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}), take: take + 1, orderBy: [{ dueAt: "asc" }, { id: "asc" }], include: { assignee: { select: { id: true, name: true, employeeCode: true } } } }), prisma.adminTask.count({ where })]); break;
      }
      case "audit":
        [rows, totalCount] = await Promise.all([prisma.adminAuditLog.findMany({ ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}), take: take + 1, orderBy: [{ createdAt: "desc" }, { id: "desc" }], include: { actor: { select: { id: true, name: true, email: true } } } }), prisma.adminAuditLog.count()]); break;
      case "logins":
        [rows, totalCount] = await Promise.all([prisma.userLoginEvent.findMany({ where: { user: { role: "EMPLOYEE" } }, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}), take: take + 1, orderBy: [{ createdAt: "desc" }, { id: "desc" }], include: { user: { select: { id: true, name: true, email: true, employeeProfile: { select: { employeeCode: true } } } } } }), prisma.userLoginEvent.count({ where: { user: { role: "EMPLOYEE" } } })]); break;
    }
    const hasMore = rows.length > take;
    const data = hasMore ? rows.slice(0, take) : rows;
    const visibleRows = resource === "employees" && !hasAdminPermission(actor, "employees", "salary.view")
      ? data.map((row) => { const safe = { ...row } as Record<string, unknown>; delete safe.salaryAmount; delete safe.salaryCurrency; return safe; })
      : data;
    return NextResponse.json({ success: true, resource, rows: visibleRows, totalCount, nextCursor: hasMore ? data[data.length - 1]?.id ?? null : null }, { headers: { "Cache-Control": "private, no-store", "Server-Timing": `total;dur=${(performance.now() - started).toFixed(1)}` } });
  } catch (error) {
    console.error("Admin workspace read failed:", error);
    return NextResponse.json({ error: "Unable to load this admin module." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Please login first." }, { status: 401 });
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body || typeof body.resource !== "string") return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const createAccess: Record<string, { module: string; capability: "add" | "edit" | "manage" }> = {
    department: { module: "departments", capability: "manage" }, role: { module: "roles", capability: "manage" },
    employee: { module: "employees", capability: "add" }, ticket: { module: "tickets", capability: "add" },
    ticketComment: { module: "tickets", capability: "edit" }, ticketReply: { module: "tickets", capability: "edit" }, refund: { module: "refunds", capability: "add" }, task: { module: "tasks", capability: "add" },
  };
  const permission = createAccess[body.resource];
  if (!permission || !hasAdminPermission(actor, permission.module, permission.capability)) return NextResponse.json({ error: "You do not have permission to add this record." }, { status: 403 });

  try {
    let entity = "";
    let id = "";
    let created: unknown;
    if (body.resource === "department") {
      const name = text(body.name, 100);
      if (!name) return NextResponse.json({ error: "Department name is required." }, { status: 400 });
      created = await prisma.department.create({ data: { name, description: text(body.description, 1000) || null } });
      entity = "Department"; id = (created as { id: string }).id;
    } else if (body.resource === "role") {
      const name = text(body.name, 100);
      const departmentId = text(body.departmentId, 100);
      if (!name) return NextResponse.json({ error: "Role or designation name is required." }, { status: 400 });
      const permissions = Array.isArray(body.permissions) ? body.permissions.filter((item): item is string => typeof item === "string").slice(0, 100) : [];
      let qualificationRequirements: Prisma.InputJsonValue = {};
      const qualificationText = text(body.qualificationRequirements, 4000);
      if (qualificationText) {
        try {
          const parsed = JSON.parse(qualificationText) as unknown;
          if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Qualification requirements must be a JSON object.");
          qualificationRequirements = auditJson(parsed);
        } catch {
          return NextResponse.json({ error: "Qualification requirements must be valid JSON, for example {\"education\":{\"value\":\"Graduate\",\"mandatory\":false}}." }, { status: 400 });
        }
      }
      created = await prisma.adminRole.create({ data: { name, description: text(body.description, 1000) || null, departmentId: departmentId || null, permissions, qualificationRequirements } });
      entity = "AdminRole"; id = (created as { id: string }).id;
    } else if (body.resource === "employee") {
      const name = text(body.name, 100);
      const email = text(body.email, 200).toLowerCase();
      if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Enter the employee name and a valid email." }, { status: 400 });
      const employeeCode = text(body.employeeCode, 30) || `QT-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      const employeeStatus = text(body.status, 30) || "APPLICANT";
      const employmentType = text(body.employmentType, 30) || "FULL_TIME";
      if (!["APPLICANT", "SELECTED", "ACTIVE", "ON_LEAVE", "SUSPENDED", "RESIGNED", "TERMINATED", "INACTIVE"].includes(employeeStatus)) return NextResponse.json({ error: "Choose a valid employee status." }, { status: 400 });
      if (!["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN"].includes(employmentType)) return NextResponse.json({ error: "Choose a valid employment type." }, { status: 400 });
      const experienceYears = typeof body.experienceYears === "number" && body.experienceYears >= 0 ? body.experienceYears : null;
      const joiningDate = typeof body.joiningDate === "string" && body.joiningDate ? new Date(body.joiningDate) : null;
      const salaryAmount = typeof body.salaryAmount === "number" && Number.isFinite(body.salaryAmount) && body.salaryAmount >= 0 ? body.salaryAmount : undefined;
      const oneTimeSecret = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, "0")).join("");
      const passwordHash = await bcrypt.hash(oneTimeSecret, 12);
      created = await prisma.$transaction(async (transaction) => {
        const account = await transaction.user.create({ data: { name, email, phone: text(body.phone, 30) || null, passwordHash, role: "EMPLOYEE", isActive: employeeStatus === "ACTIVE", mustChangePassword: true } });
        return transaction.employee.create({ data: { employeeCode, name, email, userId: account.id, phone: text(body.phone, 30) || null, address: text(body.address, 1000) || null, emergencyContact: text(body.emergencyContact, 100) || null, education: text(body.education, 300) || null, experienceYears, skills: Array.isArray(body.skills) ? body.skills.filter((item): item is string => typeof item === "string").slice(0, 40) : [], certifications: Array.isArray(body.certifications) ? body.certifications.filter((item): item is string => typeof item === "string").slice(0, 40) : [], employmentType, status: employeeStatus, joiningDate: joiningDate && !Number.isNaN(joiningDate.valueOf()) ? joiningDate : null, city: text(body.city, 100) || "Meerut", area: text(body.area, 100) || null, departmentId: text(body.departmentId, 100) || null, roleId: text(body.roleId, 100) || null, managerId: text(body.managerId, 100) || null, ...(salaryAmount !== undefined ? { salaryAmount } : {}) } });
      });
      entity = "Employee"; id = (created as { id: string }).id;
    } else if (body.resource === "ticket") {
      const subject = text(body.subject, 180);
      const description = text(body.description, 5000);
      const category = text(body.category, 40);
      if (!subject || !description || !category) return NextResponse.json({ error: "Subject, description and category are required." }, { status: 400 });
      const ticketNumber = `QT-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`;
      created = await prisma.supportTicket.create({ data: { ticketNumber, subject, description, category, priority: text(body.priority, 20) || "NORMAL", orderId: text(body.orderId, 100) || null, customerId: text(body.customerId, 100) || null, companyId: text(body.companyId, 100) || null, assignedEmployeeId: text(body.assignedEmployeeId, 100) || null } });
      entity = "SupportTicket"; id = (created as { id: string }).id;
    } else if (body.resource === "ticketComment") {
      const ticketId = text(body.ticketId, 100);
      const comment = text(body.body, 4000);
      if (!ticketId || !comment) return NextResponse.json({ error: "Ticket and note are required." }, { status: 400 });
      const ticket = await prisma.supportTicket.findUnique({ where: { id: ticketId }, select: { id: true } });
      if (!ticket) return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
      created = await prisma.ticketComment.create({ data: { ticketId, authorId: actor.id, body: comment, isInternal: true } });
      entity = "TicketComment"; id = (created as { id: string }).id;
    } else if (body.resource === "ticketReply") {
      const ticketId = text(body.ticketId, 100);
      const reply = text(body.body, 4000);
      if (!ticketId || !reply) return NextResponse.json({ error: "Ticket and reply are required." }, { status: 400 });
      const ticket = await prisma.supportTicket.findUnique({ where: { id: ticketId }, select: { id: true, status: true, source: true } });
      if (!ticket || ticket.source !== "CUSTOMER") return NextResponse.json({ error: "Customer support request not found." }, { status: 404 });
      if (["RESOLVED", "CLOSED"].includes(ticket.status)) return NextResponse.json({ error: "Reopen the request before replying to it." }, { status: 409 });
      created = await prisma.ticketComment.create({ data: { ticketId, authorId: actor.id, body: reply, isInternal: false } });
      entity = "TicketReply"; id = (created as { id: string }).id;
    } else if (body.resource === "task") {
      const title = text(body.title, 180);
      if (!title) return NextResponse.json({ error: "Task title is required." }, { status: 400 });
      const dueAt = typeof body.dueAt === "string" ? new Date(body.dueAt) : null;
      created = await prisma.adminTask.create({ data: { title, description: text(body.description, 3000) || null, priority: text(body.priority, 20) || "NORMAL", assigneeId: text(body.assigneeId, 100) || null, dueAt: dueAt && !Number.isNaN(dueAt.valueOf()) ? dueAt : null } });
      entity = "AdminTask"; id = (created as { id: string }).id;
    } else if (body.resource === "refund") {
      const orderId = text(body.orderId, 100);
      const reason = text(body.reason, 1000);
      const amount = typeof body.amount === "number" && Number.isFinite(body.amount) ? body.amount : 0;
      if (!orderId || !reason || amount <= 0) return NextResponse.json({ error: "Order, reason and a positive refund amount are required." }, { status: 400 });
      const payment = await prisma.payment.findUnique({ where: { orderId }, select: { amount: true, status: true, method: true, gatewayOrderId: true } });
      if (!payment || payment.status !== "PAID" || payment.method !== "ONLINE" || !payment.gatewayOrderId) return NextResponse.json({ error: "Only successfully paid Cashfree online orders can be refunded through this workflow." }, { status: 409 });
      const reference = `QTR${Date.now().toString(36).toUpperCase()}${crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase()}`;
      try {
        created = await prisma.$transaction(async (transaction) => {
          const existingRefunds = await transaction.refundRequest.aggregate({ where: { orderId, status: { in: ["REQUESTED", "APPROVED", "PROCESSING", "SUCCESS"] } }, _sum: { amount: true } });
          const alreadyReserved = Number(existingRefunds._sum.amount ?? 0);
          if (amount + alreadyReserved > payment.amount) throw new Error("REFUND_LIMIT_EXCEEDED");
          return transaction.refundRequest.create({ data: { reference, orderId, reason, amount, requesterId: actor.id } });
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      } catch (error) {
        if (error instanceof Error && error.message === "REFUND_LIMIT_EXCEEDED") return NextResponse.json({ error: "The requested refund exceeds the unpaid-back balance for this order." }, { status: 409 });
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return NextResponse.json({ error: "Another refund was being created for this order. Refresh and try again." }, { status: 409 });
        throw error;
      }
      entity = "RefundRequest"; id = (created as { id: string }).id;
    } else {
      return NextResponse.json({ error: "This module does not support creating records." }, { status: 400 });
    }
    await prisma.adminAuditLog.create({ data: { actorId: actor.id, action: "CREATE", entity, entityId: id, afterValue: auditJson(created) } });
    let credentialSetupEmailSent: boolean | undefined;
    if (body.resource === "employee") {
      credentialSetupEmailSent = false;
      if (isPasswordResetEmailConfigured()) {
        const employee = created as { email: string; name: string; userId: string | null };
        if (employee.userId) {
          const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
          const token = Array.from(tokenBytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
          const tokenHash = await hashResetToken(token);
          const now = new Date();
          await prisma.passwordResetToken.create({ data: { userId: employee.userId, tokenHash, expiresAt: new Date(now.getTime() + 30 * 60 * 1000) } });
          const resetUrl = new URL("/reset-password", "https://qtoo.in");
          resetUrl.hash = token;
          try {
            await sendPasswordResetEmail(employee.email, employee.name, resetUrl.toString());
            credentialSetupEmailSent = true;
          } catch (mailError) {
            await prisma.passwordResetToken.deleteMany({ where: { tokenHash } });
            console.error("Employee account setup email failed:", mailError instanceof Error ? mailError.name : "unknown");
          }
        }
      }
    }
    return NextResponse.json({ success: true, record: created, ...(credentialSetupEmailSent !== undefined ? { credentialSetupEmailSent } : {}) }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Admin workspace create failed:", error);
    const duplicate = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
    return NextResponse.json({ error: duplicate ? "A record with those unique details already exists." : "Unable to create this record." }, { status: duplicate ? 409 : 500 });
  }
}

export async function PATCH(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Please login first." }, { status: 401 });
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const id = text(body?.id, 100);
  const resource = text(body?.resource, 30);
  if (!id || !resource) return NextResponse.json({ error: "Record and module are required." }, { status: 400 });
  const capability = resource === "department" || resource === "role" ? "manage"
    : resource === "refund" ? (body?.status === "REJECTED" ? "reject" : body?.status === "REFRESH" ? "view" : "approve")
      : resource === "employee" && body?.status === "TERMINATED" ? "terminate" : "edit";
  if (!hasAdminPermission(actor, resource === "department" ? "departments" : resource === "role" ? "roles" : resource === "ticket" ? "tickets" : resource === "task" ? "tasks" : resource === "refund" ? "refunds" : "employees", capability)) return NextResponse.json({ error: "You do not have permission to update this record." }, { status: 403 });
  try {
    let entity = "";
    let before: unknown;
    let after: unknown;
    if (resource === "employee") {
      before = await prisma.employee.findUnique({ where: { id } });
      if (!before) return NextResponse.json({ error: "Employee not found." }, { status: 404 });
      const allowed = ["APPLICANT", "SELECTED", "ACTIVE", "ON_LEAVE", "SUSPENDED", "RESIGNED", "TERMINATED", "INACTIVE"];
      const status = text(body?.status, 30);
      if (!allowed.includes(status)) return NextResponse.json({ error: "Choose a valid employee status." }, { status: 400 });
      after = await prisma.$transaction(async (transaction) => {
        const updated = await transaction.employee.update({ where: { id }, data: { status, ...(typeof body?.notes === "string" ? { notes: text(body.notes, 3000) || null } : {}) } });
        const userId = (before as { userId: string | null }).userId;
        if (userId) await transaction.user.update({ where: { id: userId }, data: { isActive: status === "ACTIVE", ...(["SUSPENDED", "RESIGNED", "TERMINATED", "INACTIVE"].includes(status) ? { sessionVersion: { increment: 1 } } : {}) } });
        return updated;
      }); entity = "Employee";
    } else if (resource === "ticket") {
      before = await prisma.supportTicket.findUnique({ where: { id } });
      if (!before) return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
      const allowed = ["OPEN", "IN_PROGRESS", "WAITING", "ESCALATED", "RESOLVED", "CLOSED"];
      const status = text(body?.status, 30);
      if (!allowed.includes(status)) return NextResponse.json({ error: "Choose a valid ticket status." }, { status: 400 });
      after = await prisma.supportTicket.update({ where: { id }, data: { status, ...(typeof body?.priority === "string" ? { priority: text(body.priority, 20) } : {}), ...(typeof body?.resolution === "string" ? { resolution: text(body.resolution, 3000) || null } : {}), ...(typeof body?.assignedEmployeeId === "string" ? { assignedEmployeeId: text(body.assignedEmployeeId, 100) || null } : {}), resolvedAt: ["RESOLVED", "CLOSED"].includes(status) ? new Date() : null } }); entity = "SupportTicket";
    } else if (resource === "task") {
      before = await prisma.adminTask.findUnique({ where: { id } });
      if (!before) return NextResponse.json({ error: "Task not found." }, { status: 404 });
      const allowed = ["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"];
      const status = text(body?.status, 30);
      if (!allowed.includes(status)) return NextResponse.json({ error: "Choose a valid task status." }, { status: 400 });
      after = await prisma.adminTask.update({ where: { id }, data: { status } }); entity = "AdminTask";
    } else if (resource === "refund") {
      before = await prisma.refundRequest.findUnique({ where: { id }, include: { order: { select: { payment: { select: { amount: true, method: true, status: true, gatewayOrderId: true } } } } } });
      if (!before) return NextResponse.json({ error: "Refund request not found." }, { status: 404 });
      const status = text(body?.status, 20);
      const currentStatus = (before as { status: string }).status;
      if (status === "REJECTED") {
        if (currentStatus !== "REQUESTED") return NextResponse.json({ error: "Only a new refund request can be rejected." }, { status: 409 });
        after = await prisma.refundRequest.update({ where: { id }, data: { status: "REJECTED", approverId: actor.id, failureReason: text(body?.reason, 1000) || "Rejected by Super Admin" } });
      } else if (status === "APPROVED") {
        if (currentStatus !== "REQUESTED") return NextResponse.json({ error: "Only a new refund request can be approved." }, { status: 409 });
        if ((before as { requesterId: string }).requesterId === actor.id) return NextResponse.json({ error: "A different Super Admin must approve this refund request." }, { status: 403 });
        const payment = (before as { order: { payment: { amount: number | Prisma.Decimal; method: string; status: string; gatewayOrderId: string | null } | null } }).order.payment;
        if (!payment || payment.method !== "ONLINE" || payment.status !== "PAID" || !payment.gatewayOrderId) return NextResponse.json({ error: "The order no longer has an eligible Cashfree payment." }, { status: 409 });
        const claim = await prisma.refundRequest.updateMany({ where: { id, status: "REQUESTED" }, data: { status: "PROCESSING", approverId: actor.id, approvedAt: new Date() } });
        if (!claim.count) return NextResponse.json({ error: "Another admin has already handled this request." }, { status: 409 });
        try {
          const gatewayRefund = await initiateCashfreeRefund({ orderId: payment.gatewayOrderId, refundId: (before as { reference: string }).reference, amount: Number((before as { amount: Prisma.Decimal }).amount), note: (before as { reason: string }).reason });
          const gatewayStatus = gatewayRefund.refund_status?.toUpperCase() ?? "PENDING";
          const nextStatus = gatewayStatus === "SUCCESS" ? "SUCCESS" : ["PENDING", "PENDING_APPROVAL", "ONHOLD"].includes(gatewayStatus) ? "PROCESSING" : ["FAILED", "CANCELLED", "REJECTED"].includes(gatewayStatus) ? "FAILED" : "PROCESSING";
          after = await prisma.refundRequest.update({ where: { id }, data: { status: nextStatus, gatewayStatus, gatewayReference: gatewayRefund.cf_refund_id ?? gatewayRefund.refund_arn ?? null, processedAt: nextStatus === "SUCCESS" ? new Date() : null, failureReason: nextStatus === "FAILED" ? gatewayStatus : null } });
          if (nextStatus === "SUCCESS") {
            const refunded = await prisma.refundRequest.aggregate({ where: { orderId: (before as { orderId: string }).orderId, status: "SUCCESS" }, _sum: { amount: true } });
            if (Number(refunded._sum.amount ?? 0) >= Number(payment.amount)) await prisma.payment.updateMany({ where: { orderId: (before as { orderId: string }).orderId, status: "PAID" }, data: { status: "REFUNDED" } });
          }
        } catch (gatewayError) {
          const reason = gatewayError instanceof Error ? gatewayError.message.slice(0, 500) : "Gateway response could not be verified.";
          after = await prisma.refundRequest.update({ where: { id }, data: { status: "PROCESSING", failureReason: `Reconciliation required: ${reason}` } });
        }
      } else if (status === "REFRESH") {
        if (currentStatus !== "PROCESSING") return NextResponse.json({ error: "Only processing refunds can be reconciled." }, { status: 409 });
        const payment = (before as { order: { payment: { amount: number | Prisma.Decimal; gatewayOrderId: string | null } | null } }).order.payment;
        if (!payment?.gatewayOrderId) return NextResponse.json({ error: "The Cashfree order reference is missing." }, { status: 409 });
        const gatewayRefund = await fetchCashfreeRefund(payment.gatewayOrderId, (before as { reference: string }).reference);
        const gatewayStatus = gatewayRefund.refund_status?.toUpperCase() ?? "PENDING";
        const nextStatus = gatewayStatus === "SUCCESS" ? "SUCCESS" : ["PENDING", "PENDING_APPROVAL", "ONHOLD"].includes(gatewayStatus) ? "PROCESSING" : ["FAILED", "CANCELLED", "REJECTED"].includes(gatewayStatus) ? "FAILED" : "PROCESSING";
        after = await prisma.refundRequest.update({ where: { id }, data: { status: nextStatus, gatewayStatus, gatewayReference: gatewayRefund.cf_refund_id ?? gatewayRefund.refund_arn ?? null, processedAt: nextStatus === "SUCCESS" ? new Date() : null, failureReason: nextStatus === "FAILED" ? gatewayStatus : null } });
        if (nextStatus === "SUCCESS") {
          const refund = before as { orderId: string; amount: Prisma.Decimal };
          const refunded = await prisma.refundRequest.aggregate({ where: { orderId: refund.orderId, status: "SUCCESS" }, _sum: { amount: true } });
          if (Number(refunded._sum.amount ?? 0) >= Number(payment?.amount)) await prisma.payment.updateMany({ where: { orderId: refund.orderId, status: "PAID" }, data: { status: "REFUNDED" } });
        }
      } else {
        return NextResponse.json({ error: "Refund requests can only be approved, rejected or reconciled." }, { status: 400 });
      }
      entity = "RefundRequest";
    } else if (resource === "department") {
      before = await prisma.department.findUnique({ where: { id } });
      if (!before) return NextResponse.json({ error: "Department not found." }, { status: 404 });
      after = await prisma.department.update({ where: { id }, data: { isActive: body?.isActive === true } }); entity = "Department";
    } else if (resource === "role") {
      before = await prisma.adminRole.findUnique({ where: { id } });
      if (!before) return NextResponse.json({ error: "Role not found." }, { status: 404 });
      after = await prisma.adminRole.update({ where: { id }, data: { isActive: body?.isActive === true } }); entity = "AdminRole";
    } else {
      return NextResponse.json({ error: "This module does not support updates." }, { status: 400 });
    }
    await prisma.adminAuditLog.create({ data: { actorId: actor.id, action: "UPDATE", entity, entityId: id, beforeValue: auditJson(before), afterValue: auditJson(after) } });
    return NextResponse.json({ success: true, record: after }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Admin workspace update failed:", error);
    return NextResponse.json({ error: "Unable to update this record." }, { status: 500 });
  }
}
