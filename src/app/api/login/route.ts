import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/session";

// Precomputed cost-12 bcrypt hash used only to equalise unknown-email timing.
// Generating this hash inside a cold Cloudflare Worker doubled bcrypt CPU work
// on the first invalid login and could trigger Cloudflare error 1102.
const dummyHash = "$2b$12$0gqLe/wdSPQB6498t.Zju.IvqxLSHL5ntqoDwk01t9wwplx9ggdIS";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
  email?: string;
      employeeCode?: string;
      password?: string;
      expectedRole?: string | string[];
};
    const identifier = (body.employeeCode ?? body.email)?.trim() ?? "";
    const password = body.password;

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Employee ID or email and password are required." },
        { status: 400 }
      );
    }

    const normalizedEmail = identifier.includes("@") ? identifier.toLowerCase() : null;
    const expectedRoles = body.expectedRole === undefined
      ? undefined
      : Array.isArray(body.expectedRole)
        ? body.expectedRole
        : [body.expectedRole];
    const includeAccountRelations = {
      company: { select: { isActive: true, verificationStatus: true } },
      employeeProfile: { select: { employeeCode: true, status: true } },
    } as const;
    let user;
    if (normalizedEmail) {
      user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        include: includeAccountRelations,
      });
    } else if (/^\+?[0-9 ()-]{10,16}$/.test(identifier) && (!expectedRoles || expectedRoles.includes("CUSTOMER"))) {
      // Customer accounts can sign in with their registered phone on a new
      // device. Phone numbers are not unique in the schema, so reject
      // ambiguous matches instead of ever selecting another customer's account.
      const phone = identifier.replace(/\D/g, "");
      const matches = await prisma.user.findMany({
        where: { phone, role: "CUSTOMER" },
        take: 2,
        include: includeAccountRelations,
      });
      user = matches.length === 1 ? matches[0] : null;
    } else {
      user = await prisma.user.findFirst({
        where: { employeeProfile: { employeeCode: identifier } },
        include: includeAccountRelations,
      });
    }

    if (!user || !user.passwordHash) {
      // Burn comparable time so response timing does not reveal
      // whether an account exists for this email.
      await bcrypt.compare(password, dummyHash);
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (user.role === "EMPLOYEE" && user.lockedUntil && user.lockedUntil > new Date()) {
      return NextResponse.json({ error: "Too many failed attempts. Please wait before trying again." }, { status: 423 });
    }

    const passwordMatch = await bcrypt.compare(
  password,
  user.passwordHash
);

    if (!passwordMatch) {
      if (user.role === "EMPLOYEE") {
        const failedLoginAttempts = user.failedLoginAttempts + 1;
        const lockedUntil = failedLoginAttempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;
        await prisma.$transaction([
          prisma.user.update({ where: { id: user.id }, data: { failedLoginAttempts, lockedUntil } }),
          prisma.userLoginEvent.create({ data: { userId: user.id, success: false, ipAddress: request.headers.get("cf-connecting-ip")?.slice(0, 64) ?? null, userAgent: request.headers.get("user-agent")?.slice(0, 300) ?? null } }),
        ]);
      }
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (user.role === "EMPLOYEE" && user.mustChangePassword) {
      return NextResponse.json({ error: "Set your account password first using the secure password reset link sent to your registered email." }, { status: 403 });
    }

    if (user.role === "EMPLOYEE" && (!user.isActive || user.employeeProfile?.status !== "ACTIVE")) {
      return NextResponse.json({ error: "This employee account is inactive. Contact Qtoo administration." }, { status: 403 });
    }

    if (expectedRoles && !expectedRoles.includes(user.role)) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (user.role === "BUSINESS_ADMIN" && !user.company?.isActive) {
      return NextResponse.json(
        { error: user.company?.verificationStatus === "PENDING"
          ? "Your business registration is waiting for Super Admin verification. You can log in after approval."
          : "This business account is currently deactivated. Please contact Qtoo support." },
        { status: 403 }
      );
    }

    // Signing in on a second device should not revoke the first device's
    // session. sessionVersion is reserved for explicit revocation events
    // such as password resets and account deactivation.
    const sessionVersion = user.sessionVersion;
    if (user.role === "EMPLOYEE") {
      await prisma.$transaction([
        prisma.user.update({ where: { id: user.id }, data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() } }),
        prisma.userLoginEvent.create({ data: { userId: user.id, success: true, ipAddress: request.headers.get("cf-connecting-ip")?.slice(0, 64) ?? null, userAgent: request.headers.get("user-agent")?.slice(0, 300) ?? null } }),
      ]);
    }
    const sessionToken = await createSession(user.id, sessionVersion);

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        employeeCode: user.employeeProfile?.employeeCode ?? null,
      },
    });

    response.cookies.set("session", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      expires: new Date(0),
      path: "/",
    });
    response.cookies.set("session", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
      domain: ".qtoo.in",
    });

    return response;
  } catch (error) {
    console.error("Login error:", error);

    return NextResponse.json(
      { error: "Unable to login." },
      { status: 500 }
    );
  }
}
