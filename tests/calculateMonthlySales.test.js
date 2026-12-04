import { expect, it } from "vitest";
import { calculateMonthlySales } from "../src/eda/calculateMonthlySales.js";

it("aggregates signed amounts in chronological month order across years", () => {
    const rows = [
        { date: "2026-02-01", amount: "0" },
        { date: "2026-01-31", amount: "-0.000001", orderId: "A" },
        { date: "2025-12-31", amount: "-4.25" },
        { date: "2026-01-01", amount: "1.000002", orderId: "A" }
    ];

    expect(calculateMonthlySales(rows)).toEqual([
        { month: "2025-12", revenue: -4.25 },
        { month: "2026-01", revenue: 1.000001 },
        { month: "2026-02", revenue: 0 }
    ]);
});

it("returns no months for an empty dataset", () => {
    expect(calculateMonthlySales([])).toEqual([]);
});
