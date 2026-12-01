import { expect, it } from "vitest";
import { detectNumericColumns } from "../src/eda/detectNumericColumns.js";

it("keeps varying numeric sales and quantities while excluding mapped dimensions and identifiers", () => {
    const mapping = {
        date: "Day",
        orderId: "Order",
        customerId: "Customer",
        category: "Group",
        amount: "Sales"
    };
    const columns = [
        "Day",
        "Order",
        "Customer",
        "Group",
        "product_SKU",
        "Sales",
        "Quantity"
    ];
    const rows = ["1 234,56", " -2.50 ", "0"].map((Sales, index) => ({
        Day: index,
        Order: index,
        Customer: index,
        Group: index,
        product_SKU: index,
        Sales,
        Quantity: index
    }));

    expect(detectNumericColumns(columns, rows, mapping)).toEqual([
        "Sales",
        "Quantity"
    ]);
});

it("requires at least three numeric values, 90 percent numeric consistency, and variation", () => {
    const columns = [
        "atThreshold",
        "belowThreshold",
        "sparse",
        "constant",
        "mixed",
        "withMissing"
    ];
    const rows = Array.from({ length: 11 }, (_, index) => ({
        atThreshold: index < 9 ? index : index === 9 ? "invalid" : null,
        belowThreshold:
            index < 8
                ? index
                : index === 8
                  ? Infinity
                  : index === 9
                    ? false
                    : undefined,
        sparse: index < 2 ? index : null,
        constant: "42",
        mixed: index < 2 ? index : "unknown",
        withMissing: index < 3 ? index : " "
    }));

    expect(detectNumericColumns(columns, rows)).toEqual([
        "atThreshold",
        "withMissing"
    ]);
});

it("samples across the dataset including the last row", () => {
    // Only the first, middle, and last rows carry values.
    const rows = Array.from({ length: 399 }, () => ({}));
    rows[0] = { Sales: 1 };
    rows[198] = { Sales: 2 };
    rows[398] = { Sales: 3 };

    expect(detectNumericColumns(["Sales"], rows)).toEqual(["Sales"]);
});

it("returns no candidates for empty or malformed input", () => {
    expect(detectNumericColumns(["Sales"], [])).toEqual([]);
    expect(detectNumericColumns(null, [])).toEqual([]);
    expect(detectNumericColumns(["Sales"], null)).toEqual([]);
});
