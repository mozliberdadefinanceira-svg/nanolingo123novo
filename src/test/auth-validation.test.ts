import { describe, expect, it } from "vitest";
import { authFormSchema } from "@/lib/auth-validation";

const form = { mode: "signup", method: "phone", country: "MZ", name: "Ana", contact: "841234567", password: "a", confirmPw: "a" };
describe("mandatory account fields", () => {
  it("rejects an empty or whitespace-only name", () => {
    expect(authFormSchema.safeParse({ ...form, name: "  " }).success).toBe(false);
  });
  it("rejects a missing cellphone", () => {
    expect(authFormSchema.safeParse({ ...form, contact: "" }).success).toBe(false);
  });
  it("rejects a missing email when email is selected", () => {
    expect(authFormSchema.safeParse({ ...form, method: "email", contact: "" }).success).toBe(false);
  });
  it("rejects a missing password", () => {
    expect(authFormSchema.safeParse({ ...form, password: "" }).success).toBe(false);
  });
  it("rejects a missing confirmation", () => {
    expect(authFormSchema.safeParse({ ...form, confirmPw: "" }).success).toBe(false);
  });
  it("rejects different confirmation without imposing a minimum password length", () => {
    expect(authFormSchema.safeParse({ ...form, confirmPw: "b" }).success).toBe(false);
    expect(authFormSchema.safeParse(form).success).toBe(true);
  });
  it("accepts a login without signup-only fields", () => {
    expect(authFormSchema.safeParse({ ...form, mode: "login", name: "", confirmPw: "" }).success).toBe(true);
  });
});