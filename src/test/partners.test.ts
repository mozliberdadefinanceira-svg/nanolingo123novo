import { describe, expect, it } from "vitest";
import { availableBalance, canWithdraw, cleanPixKey, commissionFor, commissionStatus, filterWithdrawals, localMzNumber, type Currency } from "@/lib/partners";
import { daysLeft, planExpiry } from "@/lib/plans";

describe("partner rules", () => {
  it("pays MZ commissions 100 / 165 MT", () => { expect(commissionFor("MZN", "basic")).toBe(100); expect(commissionFor("MZN", "advanced")).toBe(165); });
  it("pays BR commissions R$10 / R$16,90", () => { expect(commissionFor("BRL", "basic")).toBe(10); expect(commissionFor("BRL", "advanced")).toBe(16.9); });
  it("keeps a commission pending for 24 hours", () => {
    const at = "2026-01-02T10:00:00Z";
    expect(commissionStatus(at, new Date("2026-01-02T09:59:00Z"))).toBe("Pendente");
    expect(commissionStatus(at, new Date("2026-01-02T10:00:00Z"))).toBe("Disponível");
  });
  it("requires 120 MT to withdraw", () => {
    expect(canWithdraw({ pending: 0, earned: 119, inReview: 0, withdrawn: 0 }, "MZN")).toBe(false);
    expect(canWithdraw({ pending: 0, earned: 120, inReview: 0, withdrawn: 0 }, "MZN")).toBe(true);
  });
  it("requires R$12 to withdraw", () => {
    expect(canWithdraw({ pending: 50, earned: 11.99, inReview: 0, withdrawn: 0 }, "BRL")).toBe(false);
    expect(canWithdraw({ pending: 0, earned: 12, inReview: 0, withdrawn: 0 }, "BRL")).toBe(true);
  });
  it("removes requested and paid withdrawals from the available balance", () => { expect(availableBalance({ pending: 0, earned: 430, inReview: 100, withdrawn: 165 })).toBe(165); });
  it("copies MZ numbers as 9 local digits", () => { expect(localMzNumber("+258 84 129 1074")).toBe("841291074"); expect(localMzNumber("841291074")).toBe("841291074"); });
  it("cleans CPF Pix keys", () => { expect(cleanPixKey("123.456.789-00", "cpf")).toBe("12345678900"); });
  it("paid plans last 3 months", () => {
    expect(planExpiry(new Date("2026-01-15T00:00:00Z")).toISOString()).toBe("2026-04-15T00:00:00.000Z");
    expect(daysLeft("2026-04-15T00:00:00Z", new Date("2026-04-05T00:00:00Z"))).toBe(10);
  });
  const withdrawals: { id: string; status: string; createdAt: string; currency: Currency }[] = [
    { id: "pending-mz", status: "pending", createdAt: "2026-11-28T10:00:00Z", currency: "MZN" },
    { id: "paid-br", status: "paid", createdAt: "2026-11-27T10:00:00Z", currency: "BRL" },
    { id: "rejected-mz", status: "rejected", createdAt: "2026-11-26T10:00:00Z", currency: "MZN" },
  ];
  it("separates pending withdrawals from paid and rejected history", () => {
    const filters = { view: "pending" as const, country: "" as const, from: "", to: "" };
    expect(filterWithdrawals(withdrawals, filters, "UTC").map(w => w.id)).toEqual(["pending-mz"]);
    expect(filterWithdrawals(withdrawals, { ...filters, view: "history" }, "UTC").map(w => w.id)).toEqual(["paid-br", "rejected-mz"]);
  });
  it("filters withdrawals by Mozambique or Brazil", () => {
    const filters = { view: "history" as const, country: "BR" as const, from: "", to: "" };
    expect(filterWithdrawals(withdrawals, filters, "UTC").map(w => w.id)).toEqual(["paid-br"]);
  });
  it("includes both selected dates in the withdrawal period", () => {
    const filters = { view: "history" as const, country: "" as const, from: "2026-11-26", to: "2026-11-27" };
    expect(filterWithdrawals(withdrawals, filters, "UTC").map(w => w.id)).toEqual(["paid-br", "rejected-mz"]);
  });
});
