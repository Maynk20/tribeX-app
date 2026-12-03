import { createServerFn } from "@tanstack/react-start";

type SignInInput = { email: string };
type SignUpInput = { email: string; full_name: string; username: string };
type VerifySignInInput = { email: string; code: string };
type VerifySignUpInput = { email: string; code: string; full_name: string; username: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-z0-9_]{3,24}$/;
const CODE_RE = /^\d{6}$/;

function asRecord(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object") throw new Error("Invalid request payload");
  return input as Record<string, unknown>;
}

function parseEmailInput(input: unknown): SignInInput {
  const obj = asRecord(input);
  const email = typeof obj.email === "string" ? obj.email.trim().toLowerCase() : "";
  if (!EMAIL_RE.test(email)) throw new Error("Please enter a valid email address");
  return { email };
}

function parseSignUpInput(input: unknown): SignUpInput {
  const { email } = parseEmailInput(input);
  const obj = asRecord(input);
  const full_name = typeof obj.full_name === "string" ? obj.full_name.trim() : "";
  const username = typeof obj.username === "string" ? obj.username.trim().toLowerCase() : "";
  if (full_name.length < 2) throw new Error("Full name must be at least 2 characters");
  if (!USERNAME_RE.test(username)) {
    throw new Error("Username: 3–24 lowercase letters, numbers, or underscores");
  }
  return { email, full_name, username };
}

function parseVerifySignInInput(input: unknown): VerifySignInInput {
  const { email } = parseEmailInput(input);
  const obj = asRecord(input);
  const code = typeof obj.code === "string" ? obj.code.trim() : "";
  if (!CODE_RE.test(code)) throw new Error("Code must be 6 digits");
  return { email, code };
}

function parseVerifySignUpInput(input: unknown): VerifySignUpInput {
  const signup = parseSignUpInput(input);
  const { code } = parseVerifySignInInput(input);
  return { ...signup, code };
}

export const requestSignInOtp = createServerFn({ method: "POST" })
  .validator(parseEmailInput)
  .handler(async ({ data }) => {
    const { handleRequestSignInOtp } = await import("@/lib/otp-auth.server");
    return handleRequestSignInOtp(data);
  });

export const requestSignUpOtp = createServerFn({ method: "POST" })
  .validator(parseSignUpInput)
  .handler(async ({ data }) => {
    const { handleRequestSignUpOtp } = await import("@/lib/otp-auth.server");
    return handleRequestSignUpOtp(data);
  });

export const verifySignInOtp = createServerFn({ method: "POST" })
  .validator(parseVerifySignInInput)
  .handler(async ({ data }) => {
    const { handleVerifySignInOtp } = await import("@/lib/otp-auth.server");
    return handleVerifySignInOtp(data);
  });

export const verifySignUpOtp = createServerFn({ method: "POST" })
  .validator(parseVerifySignUpInput)
  .handler(async ({ data }) => {
    const { handleVerifySignUpOtp } = await import("@/lib/otp-auth.server");
    return handleVerifySignUpOtp(data);
  });
