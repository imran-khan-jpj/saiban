import { describe, expect, it } from "vitest";
import {
  computeBalanceAfterPayment,
  getFullBalancePayableAmount,
  normalizeCustomerBalance,
} from "@/lib/payment-balance";

describe("normalizeCustomerBalance", () => {
  it("returns settled for null/undefined or zero balance", () => {
    expect(normalizeCustomerBalance(null)).toEqual({
      direction: "settled",
      absoluteAmount: 0,
      signedOwed: 0,
    });
    expect(
      normalizeCustomerBalance({ direction: "settled", absoluteAmount: 0 }),
    ).toEqual({
      direction: "settled",
      absoluteAmount: 0,
      signedOwed: 0,
    });
  });

  it("normalizes customer_owes as positive signedOwed", () => {
    expect(
      normalizeCustomerBalance({
        direction: "customer_owes",
        absoluteAmount: "1250.50",
      }),
    ).toEqual({
      direction: "customer_owes",
      absoluteAmount: 1250.5,
      signedOwed: 1250.5,
    });
  });

  it("normalizes we_owe_customer as negative signedOwed", () => {
    expect(
      normalizeCustomerBalance({
        direction: "we_owe_customer",
        absoluteAmount: 400,
      }),
    ).toEqual({
      direction: "we_owe_customer",
      absoluteAmount: 400,
      signedOwed: -400,
    });
  });
});

describe("computeBalanceAfterPayment", () => {
  it("reduces pending balance on partial payment", () => {
    const result = computeBalanceAfterPayment(
      { direction: "customer_owes", absoluteAmount: 1000 },
      350.25,
    );
    expect(result).toEqual({
      direction: "customer_owes",
      absoluteAmount: 649.75,
      signedOwed: 649.75,
    });
  });

  it("settles balance on exact full payment", () => {
    const result = computeBalanceAfterPayment(
      { direction: "customer_owes", absoluteAmount: 1000 },
      "1000.00",
    );
    expect(result).toEqual({
      direction: "settled",
      absoluteAmount: 0,
      signedOwed: 0,
    });
  });

  it("converts overpayment into advance (we_owe_customer)", () => {
    const result = computeBalanceAfterPayment(
      { direction: "customer_owes", absoluteAmount: 1000 },
      1250,
    );
    expect(result).toEqual({
      direction: "we_owe_customer",
      absoluteAmount: 250,
      signedOwed: -250,
    });
  });

  it("increases advance when customer already has advance credit", () => {
    const result = computeBalanceAfterPayment(
      { direction: "we_owe_customer", absoluteAmount: 300 },
      200,
    );
    expect(result).toEqual({
      direction: "we_owe_customer",
      absoluteAmount: 500,
      signedOwed: -500,
    });
  });
});

describe("getFullBalancePayableAmount", () => {
  it("returns formatted 2-decimal string when customer owes money", () => {
    expect(
      getFullBalancePayableAmount({
        direction: "customer_owes",
        absoluteAmount: 1250.5,
      }),
    ).toBe("1250.50");
  });

  it("returns null when settled or customer has advance credit", () => {
    expect(
      getFullBalancePayableAmount({ direction: "settled", absoluteAmount: 0 }),
    ).toBeNull();
    expect(
      getFullBalancePayableAmount({
        direction: "we_owe_customer",
        absoluteAmount: 500,
      }),
    ).toBeNull();
  });
});
