import { describe, expect, it } from "vitest";
import type { TopProductRow } from "@/app/api/dashboard/use-dashboard-top-products";
import { prepareTopProducts } from "@/lib/top-products";

describe("prepareTopProducts", () => {
  it("sorts strictly descending by profit when cost data is available", () => {
    const rows: TopProductRow[] = [
      {
        productId: "p1",
        name: "High Revenue Low Profit",
        unitsSold: 100,
        revenue: "500000.00",
        cost: "480000.00",
        profit: "20000.00",
        margin: "4.0",
      },
      {
        productId: "p2",
        name: "Highest Profit",
        unitsSold: 40,
        revenue: "300000.00",
        cost: "150000.00",
        profit: "150000.00",
        margin: "50.0",
      },
      {
        productId: "p3",
        name: "Mid Profit",
        unitsSold: 60,
        revenue: "200000.00",
        cost: "120000.00",
        profit: "80000.00",
        margin: "40.0",
      },
    ];

    const result = prepareTopProducts(rows);

    expect(result.mode).toBe("profit");
    expect(result.hasCostData).toBe(true);
    expect(result.rows.map((r) => r.productId)).toEqual(["p2", "p3", "p1"]);
    expect(result.rows.map((r) => r.profit)).toEqual([150000, 80000, 20000]);
    expect(result.rows.map((r) => r.margin)).toEqual([50, 40, 4]);
  });

  it("derives profit and margin from revenue - cost when profit/margin fields are omitted", () => {
    const rows: TopProductRow[] = [
      {
        productId: "p1",
        name: "Product A",
        unitsSold: 10,
        revenue: 2500,
        cost: 1800,
      },
      {
        productId: "p2",
        name: "Product B",
        unitsSold: 5,
        revenue: 2000,
        cost: 1000,
      },
    ];

    const result = prepareTopProducts(rows);

    expect(result.mode).toBe("profit");
    expect(result.rows.map((r) => r.productId)).toEqual(["p2", "p1"]);
    expect(result.rows[0].profit).toBe(1000);
    expect(result.rows[0].margin).toBe(50);
    expect(result.rows[1].profit).toBe(700);
    expect(result.rows[1].margin).toBe(28);
  });

  it("places uncosted rows after costed rows without showing misleading 100% profit", () => {
    const rows: TopProductRow[] = [
      {
        productId: "uncosted",
        name: "Legacy Product",
        unitsSold: 50,
        revenue: 100000,
        cost: 0,
        profit: 100000,
        margin: 100,
      },
      {
        productId: "costed",
        name: "Costed Product",
        unitsSold: 20,
        revenue: 50000,
        cost: 35000,
        profit: 15000,
        margin: 30,
      },
    ];

    const result = prepareTopProducts(rows);

    expect(result.mode).toBe("profit");
    expect(result.hasCostData).toBe(true);
    expect(result.rows.map((r) => r.productId)).toEqual(["costed", "uncosted"]);
    expect(result.rows[0].profit).toBe(15000);
    expect(result.rows[1].cost).toBeNull();
    expect(result.rows[1].profit).toBeNull();
    expect(result.rows[1].margin).toBeNull();
  });

  it("falls back to revenue mode and sorts strictly descending by revenue when no cost data exists", () => {
    const rows: TopProductRow[] = [
      {
        productId: "p1",
        name: "Small Seller",
        unitsSold: 10,
        revenue: "12000.50",
        cost: 0,
      },
      {
        productId: "p2",
        name: "Top Seller",
        unitsSold: 80,
        revenue: "95000.00",
        cost: null,
      },
      {
        productId: "p3",
        name: "Runner Up",
        unitsSold: 35,
        revenue: "45000.00",
      },
    ];

    const result = prepareTopProducts(rows);

    expect(result.mode).toBe("revenue");
    expect(result.hasCostData).toBe(false);
    expect(result.rows.map((r) => r.productId)).toEqual(["p2", "p3", "p1"]);
    expect(result.rows.map((r) => r.revenue)).toEqual([95000, 45000, 12000.5]);
  });

  it("handles negative profit (selling below cost) accurately", () => {
    const rows: TopProductRow[] = [
      {
        productId: "loss",
        name: "Discounted Item",
        unitsSold: 10,
        revenue: 1000,
        cost: 1200,
        profit: -200,
        margin: -20,
      },
      {
        productId: "gain",
        name: "Profitable Item",
        unitsSold: 5,
        revenue: 1000,
        cost: 700,
        profit: 300,
        margin: 30,
      },
    ];

    const result = prepareTopProducts(rows);

    expect(result.mode).toBe("profit");
    expect(result.rows.map((r) => r.productId)).toEqual(["gain", "loss"]);
    expect(result.rows[1].profit).toBe(-200);
    expect(result.rows[1].margin).toBe(-20);
  });

  it("returns empty array cleanly", () => {
    const result = prepareTopProducts([]);

    expect(result.hasCostData).toBe(false);
    expect(result.mode).toBe("revenue");
    expect(result.rows).toEqual([]);
  });
});
