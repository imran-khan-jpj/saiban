import { parseCurrency, roundCurrency, type CurrencyAmount } from "@/lib/utils";

export type BalanceDirection = "customer_owes" | "we_owe_customer" | "settled";

export interface CustomerBalanceSnapshot {
  direction: BalanceDirection;
  absoluteAmount: number;
  /** Signed amount owed by the customer (+ means customer owes us, - means advance/we owe customer). */
  signedOwed: number;
}

/**
 * Normalize a customer's balance object (from API) into a canonical snapshot.
 */
export function normalizeCustomerBalance(balance?: {
  netBalance?: CurrencyAmount;
  direction?: string;
  absoluteAmount?: CurrencyAmount;
} | null): CustomerBalanceSnapshot {
  if (!balance) {
    return { direction: "settled", absoluteAmount: 0, signedOwed: 0 };
  }

  const abs = Math.abs(parseCurrency(balance.absoluteAmount));
  if (abs < 0.005 || balance.direction === "settled") {
    return { direction: "settled", absoluteAmount: 0, signedOwed: 0 };
  }

  if (balance.direction === "we_owe_customer") {
    return {
      direction: "we_owe_customer",
      absoluteAmount: roundCurrency(abs),
      signedOwed: roundCurrency(-abs),
    };
  }

  // Default for "customer_owes" or "customer_owes_us"
  return {
    direction: "customer_owes",
    absoluteAmount: roundCurrency(abs),
    signedOwed: roundCurrency(abs),
  };
}

/**
 * Compute the projected customer balance after recording a payment of `paymentAmount`.
 * Recording a payment credits the customer's account, reducing what they owe
 * (or increasing their advance if they overpay or already had credit).
 */
export function computeBalanceAfterPayment(
  currentBalance: {
    netBalance?: CurrencyAmount;
    direction?: string;
    absoluteAmount?: CurrencyAmount;
  } | null | undefined,
  paymentAmount: CurrencyAmount,
): CustomerBalanceSnapshot {
  const current = normalizeCustomerBalance(currentBalance);
  const payment = Math.max(0, parseCurrency(paymentAmount));
  const nextSigned = roundCurrency(current.signedOwed - payment);

  if (Math.abs(nextSigned) < 0.005) {
    return { direction: "settled", absoluteAmount: 0, signedOwed: 0 };
  }

  if (nextSigned > 0) {
    return {
      direction: "customer_owes",
      absoluteAmount: roundCurrency(nextSigned),
      signedOwed: nextSigned,
    };
  }

  return {
    direction: "we_owe_customer",
    absoluteAmount: roundCurrency(Math.abs(nextSigned)),
    signedOwed: nextSigned,
  };
}

/**
 * Return the full outstanding amount string suitable for pre-filling the payment input,
 * or null if the customer does not currently owe anything.
 */
export function getFullBalancePayableAmount(
  currentBalance: {
    netBalance?: CurrencyAmount;
    direction?: string;
    absoluteAmount?: CurrencyAmount;
  } | null | undefined,
): string | null {
  const current = normalizeCustomerBalance(currentBalance);
  if (current.direction !== "customer_owes" || current.absoluteAmount <= 0) {
    return null;
  }
  return current.absoluteAmount.toFixed(2);
}
