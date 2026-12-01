import { describe, expect, it } from "vitest";
import {
    buildPreparationIssues,
    normalizeOptionalText,
    OPTIONAL_FIELDS,
    MAPPING_FIELDS
} from "../src/preparation/buildPreparationIssues.js";

const mapping = {
    date: "day",
    amount: "total",
    customerId: "customer",
    orderId: "order",
    category: "product"
};

// Create a valid prepared row for testing.
function createRow(overrides = {}) {
    return {
        recordNumber: 1,
        date: "2026-11-01",
        amount: "100",
        customerId: "C001",
        orderId: "O001",
        category: "A",
        dateStatus: "valid",
        amountStatus: "valid",
        validForSales: true,
        ...overrides
    };
}

describe("normalizeOptionalText", () => {
    it("trims text values", () => {
        expect(
            normalizeOptionalText({ customer: "  C001  " }, "customer")
        ).toBe("C001");
    });

    it("returns null for missing or empty values", () => {
        expect(normalizeOptionalText({}, "customer")).toBeNull();
        expect(
            normalizeOptionalText({ customer: "   " }, "customer")
        ).toBeNull();
        expect(
            normalizeOptionalText({ customer: null }, "customer")
        ).toBeNull();
    });

    it("returns null when the column is not mapped", () => {
        expect(normalizeOptionalText({ customer: "C001" }, null)).toBeNull();
    });

    it("converts non-string values to text", () => {
        expect(normalizeOptionalText({ customer: 123 }, "customer")).toBe(
            "123"
        );
        expect(normalizeOptionalText({ customer: 0 }, "customer")).toBe("0");
    });
});

describe("preparation field constants", () => {
    it("defines optional and mapping fields", () => {
        expect(OPTIONAL_FIELDS).toEqual(["customerId", "orderId", "category"]);

        expect(MAPPING_FIELDS).toEqual([
            "date",
            "amount",
            "customerId",
            "orderId",
            "category"
        ]);
    });
});

describe("buildPreparationIssues", () => {
    it("returns no issues for a valid row", () => {
        expect(buildPreparationIssues([createRow()], mapping, [])).toEqual([]);
    });

    it.each([
        ["missing", "MISSING_DATE"],
        ["invalid", "INVALID_DATE"]
    ])("reports a %s date", (dateStatus, code) => {
        const row = createRow({ date: null, dateStatus });

        expect(buildPreparationIssues([row], mapping, [])).toContainEqual({
            code,
            severity: "error",
            recordNumber: 1,
            field: "date"
        });
    });

    it.each([
        ["missing", "MISSING_AMOUNT"],
        ["invalid", "INVALID_AMOUNT"]
    ])("reports a %s amount", (amountStatus, code) => {
        const row = createRow({ amount: null, amountStatus });

        expect(buildPreparationIssues([row], mapping, [])).toContainEqual({
            code,
            severity: "error",
            recordNumber: 1,
            field: "amount"
        });
    });

    it("reports a negative amount as a warning", () => {
        const row = createRow({
            amount: "-50",
            amountStatus: "negative"
        });

        expect(buildPreparationIssues([row], mapping, [])).toContainEqual({
            code: "NEGATIVE_AMOUNT",
            severity: "warning",
            recordNumber: 1,
            field: "amount"
        });
    });

    it.each(["customerId", "orderId", "category"])(
        "reports a missing optional field: %s",
        (field) => {
            const row = createRow({ [field]: null });

            expect(buildPreparationIssues([row], mapping, [])).toContainEqual({
                code: "MISSING_OPTIONAL_VALUE",
                severity: "warning",
                recordNumber: 1,
                field
            });
        }
    );

    it("does not warn about an unmapped optional field", () => {
        const row = createRow({ customerId: null });
        const partialMapping = {
            ...mapping,
            customerId: null
        };

        expect(buildPreparationIssues([row], partialMapping, [])).toEqual([]);
    });

    it("reports both rows when a valid sales record is duplicated", () => {
        const rows = [
            createRow({ recordNumber: 1 }),
            createRow({ recordNumber: 2 })
        ];

        const issues = buildPreparationIssues(rows, mapping, []);
        const duplicates = issues.filter(
            ({ code }) => code === "POSSIBLE_DUPLICATE"
        );

        expect(duplicates).toEqual([
            {
                code: "POSSIBLE_DUPLICATE",
                severity: "warning",
                recordNumber: 1,
                field: null
            },
            {
                code: "POSSIBLE_DUPLICATE",
                severity: "warning",
                recordNumber: 2,
                field: null
            }
        ]);
    });

    it("does not classify invalid sales rows as duplicates", () => {
        const rows = [
            createRow({ recordNumber: 1, validForSales: false }),
            createRow({ recordNumber: 2, validForSales: false })
        ];

        const issues = buildPreparationIssues(rows, mapping, []);

        expect(
            issues.filter(({ code }) => code === "POSSIBLE_DUPLICATE")
        ).toEqual([]);
    });

    it("reports repeated order IDs even for different sales records", () => {
        const rows = [
            createRow({ recordNumber: 1, amount: "100" }),
            createRow({ recordNumber: 2, amount: "200" })
        ];

        const issues = buildPreparationIssues(rows, mapping, []);
        const repeated = issues.filter(
            ({ code }) => code === "REPEATED_ORDER_ID"
        );

        expect(repeated).toEqual([
            {
                code: "REPEATED_ORDER_ID",
                severity: "warning",
                recordNumber: 1,
                field: "orderId"
            },
            {
                code: "REPEATED_ORDER_ID",
                severity: "warning",
                recordNumber: 2,
                field: "orderId"
            }
        ]);
    });

    it("does not report missing order IDs as repeated", () => {
        const rows = [
            createRow({ recordNumber: 1, orderId: null }),
            createRow({ recordNumber: 2, orderId: null })
        ];

        const issues = buildPreparationIssues(rows, mapping, []);

        expect(
            issues.filter(({ code }) => code === "REPEATED_ORDER_ID")
        ).toEqual([]);
    });

    it("reports high-value outliers using record numbers", () => {
        const rows = [
            createRow({ recordNumber: 1 }),
            createRow({ recordNumber: 2, orderId: "O002" })
        ];

        const issues = buildPreparationIssues(rows, mapping, [2]);

        expect(issues).toContainEqual({
            code: "HIGH_VALUE_OUTLIER",
            severity: "warning",
            recordNumber: 2,
            field: "amount"
        });
    });

    it("returns issues for several different problems in one row", () => {
        const row = createRow({
            date: null,
            dateStatus: "invalid",
            amount: "-50",
            amountStatus: "negative",
            customerId: null,
            validForSales: false
        });

        const issues = buildPreparationIssues([row], mapping, []);

        expect(issues.map(({ code }) => code)).toEqual([
            "INVALID_DATE",
            "NEGATIVE_AMOUNT",
            "MISSING_OPTIONAL_VALUE"
        ]);
    });

    it("does not change the prepared rows", () => {
        const row = Object.freeze(createRow());
        const rows = Object.freeze([row]);

        buildPreparationIssues(rows, mapping, []);

        expect(row.amount).toBe("100");
        expect(row.date).toBe("2026-11-01");
    });
});
