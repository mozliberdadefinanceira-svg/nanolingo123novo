import { describe, expect, it } from "vitest";
import { paymentSettingsSchema, readPaymentSettings } from "@/lib/payments";
import { paymentImagePathSchema } from "@/lib/plans";

describe("payment settings", () => {
  it("fills every missing field with empty values", () => {
    const s = readPaymentSettings(null);
    expect(s.mz.mpesa.number).toBe("");
    expect(s.br.pixBasic).toBe("");
  });
  it("keeps saved MT and R$ prices", () => {
    const s = readPaymentSettings({ mz: { basic: "500", advanced: "900" }, br: { basic: "29,90" } });
    expect(s.mz.basic).toBe("500");
    expect(s.br.basic).toBe("29,90");
  });
  it("rejects a price that is not a number", () => {
    expect(paymentSettingsSchema.safeParse({ mz: { basic: "abc" }, br: {} }).success).toBe(false);
  });
  it("allows admin image filenames but rejects traversal and arbitrary paths", () => {
    expect(paymentImagePathSchema.safeParse("9b4f8f7e-32d2-4c3b-9f3b-31f36de0e6a0.png").success).toBe(true);
    expect(paymentImagePathSchema.safeParse("../payment-proofs/private.pdf").success).toBe(false);
    expect(paymentImagePathSchema.safeParse("other-bucket/receipt.jpg").success).toBe(false);
  });
});
