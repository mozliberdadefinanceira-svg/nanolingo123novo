import { describe, expect, it } from "vitest";
import { paymentRequestSchema, paymentSupportLink, planAllows, purchasablePlans, requiredPlan, reviewSchema } from "@/lib/plans";

describe("plan access rules", () => {
  it("free covers 1.1 to 1.4", () => { expect(planAllows("free", "1.1")).toBe(true); expect(planAllows("free", "1.4")).toBe(true); expect(planAllows("free", "1.5")).toBe(false); });
  it("1.5 Quem eu sou asks for Básico", () => expect(requiredPlan("1.5")).toBe("basic"));
  it("basic covers up to 4.2 and stops at 4.3", () => { expect(planAllows("basic", "4.2")).toBe(true); expect(planAllows("basic", "4.3")).toBe(false); });
  it("advanced opens 4.3 through level 10", () => { expect(planAllows("advanced", "4.3")).toBe(true); expect(planAllows("advanced", "10.1")).toBe(true); });
  it("a Básico student can only upgrade to Avançado", () => { expect(purchasablePlans("basic")).toEqual(["advanced"]); expect(purchasablePlans("advanced")).toEqual([]); });
  it("a request needs a transaction number or receipt", () => {
    expect(paymentRequestSchema.safeParse({ plan: "basic", country: "MZ", method: "mpesa" }).success).toBe(false);
    expect(paymentRequestSchema.safeParse({ plan: "basic", country: "MZ", method: "mpesa", reference: "ABC123" }).success).toBe(true);
    expect(paymentRequestSchema.safeParse({ plan: "basic", country: "BR", method: "mpesa", reference: "x" }).success).toBe(false);
  });
});

describe("payment review rules", () => {
  const id = "32258735-ab83-4df3-8807-ba6198e660ab";
  it("requires a reason before rejecting a receipt", () => {
    expect(reviewSchema.safeParse({ id, approve: false }).success).toBe(false);
    expect(reviewSchema.safeParse({ id, approve: false, reason: "   " }).success).toBe(false);
    expect(reviewSchema.parse({ id, approve: false, reason: "  Comprovativo duplicado ou já utilizado  " }).reason).toBe("Comprovativo duplicado ou já utilizado");
  });
  it("accepts a manual rejection reason and confirmation without a rejection reason", () => {
    expect(reviewSchema.safeParse({ id, approve: false, reason: "A transferência foi enviada para outra conta." }).success).toBe(true);
    expect(reviewSchema.safeParse({ id, approve: true }).success).toBe(true);
  });
  it("sends support requests to +258 841291074 with the rejection reason and request id", () => {
    const url = new URL(paymentSupportLink(id, "Valor ou dados divergentes"));
    expect(url.origin).toBe("https://wa.me");
    expect(url.pathname).toBe("/258841291074");
    expect(url.searchParams.get("text")).toContain(id);
    expect(url.searchParams.get("text")).toContain("Valor ou dados divergentes");
  });
});
