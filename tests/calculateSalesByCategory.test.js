import { expect, it } from "vitest";
import { calculateSalesByCategory } from "../src/eda/calculateSalesByCategory.js";

it("trims category labels, sums signed sales, and sorts the groups", () => {
    const rows = [
        { category: "Tools", amount: "0" },
        { category: " Books ", amount: "2.000001" },
        { category: "Books", amount: "-0.000001" },
        { category: "Gifts", amount: "-3.25" },
        { category: "Books", amount: null },
        { category: "Books" },
        { category: null, amount: "100" },
        { category: "  ", amount: "100" },
        { amount: "100" }
    ];

    expect(calculateSalesByCategory(rows)).toEqual([
        { category: "Books", revenue: 2 },
        { category: "Gifts", revenue: -3.25 },
        { category: "Tools", revenue: 0 }
    ]);
});

it("returns no groups for an empty dataset", () => {
    expect(calculateSalesByCategory([])).toEqual([]);
});

it.each(["invalid", "1.0000001", "1.a"])(
    "rejects malformed amount %s",
    (amount) => {
        expect(() =>
            calculateSalesByCategory([{ category: "Books", amount }])
        ).toThrow("Invalid normalized sales amount.");
    }
);
