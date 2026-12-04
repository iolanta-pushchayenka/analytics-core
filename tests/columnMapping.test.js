import { expect, it } from "vitest";
import {
    detectColumnMapping,
    normalizeColumnName
} from "../src/preparation/columnMapping.js";

it("matches normalized aliases, preserves original headers, and leaves ambiguous fields empty", () => {
    const columns = [
        " ORDER_Date ",
        "Sales",
        "Revenue",
        "buyer-ID",
        "Product Category",
        "Notes"
    ];

    expect(normalizeColumnName(columns[0])).toBe("orderdate");
    expect(detectColumnMapping(columns)).toEqual({
        date: " ORDER_Date ",
        amount: "",
        customerId: "buyer-ID",
        orderId: "",
        category: "Product Category"
    });
});
