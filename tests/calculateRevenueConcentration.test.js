import { calculateTotalRevenue } from "../src/eda/calculateKpis.js";
import { describe, expect, it } from "vitest";
import {
    calculateRevenueConcentration,
    validateDataset
} from "../src/index.js";

const mapping = { customerId: "Customer", amount: "Sales", date: "Date" };
const row = (customerId, amount, validForSales = true) => ({
    customerId,
    amount: String(amount),
    validForSales
});
const calculate = (...rows) => calculateRevenueConcentration(rows, mapping);

describe("calculateRevenueConcentration", () => {
    it("includes a prepared refund in net revenue without an order mapping", () => {
        const { preparedRows } = validateDataset(
            ["500", "-100"].map((Sales) => ({
                Customer: "A",
                Sales,
                Date: "01/01/26"
            })),
            Object.values(mapping),
            mapping,
            { date: "DMY_SLASH", amount: "dot", twoDigitYearCentury: 2000 }
        );
        expect(preparedRows[1]).toMatchObject({
            amountStatus: "negative",
            validForSales: true
        });
        const result = calculateRevenueConcentration(preparedRows, mapping);
        expect(result).toEqual({
            status: "available",
            reason: null,
            customerCount: 1,
            top20Count: 1,
            remainingCount: 0,
            top20Revenue: 400,
            remainingRevenue: 0,
            totalRevenue: 400,
            top20RevenuePercent: 100,
            remainingRevenuePercent: 0,
            customersFor80Percent: 1
        });
        expect(result.totalRevenue).toBe(
            Number(calculateTotalRevenue(preparedRows))
        );
    });

    it("ranks net balances after refunds and skips unlinked or ineligible rows", () => {
        const rows = [
            row("A", -450),
            row("A", 500),
            row("B", 800),
            row("C", 50),
            row("D", 50),
            row("E", 50),
            row(null, 1000),
            row("B", -600, false),
            row("F", 1000, false)
        ];
        const original = structuredClone(rows);
        expect(calculateRevenueConcentration(rows, mapping)).toEqual({
            status: "available",
            reason: null,
            customerCount: 5,
            top20Count: 1,
            remainingCount: 4,
            top20Revenue: 800,
            remainingRevenue: 200,
            totalRevenue: 1000,
            top20RevenuePercent: 80,
            remainingRevenuePercent: 20,
            customersFor80Percent: 1
        });
        expect(rows).toEqual(original);
    });

    it("keeps fully refunded customers and rounds the top group up", () => {
        expect(
            calculate(
                row("A", 5),
                row("B", 2),
                row("C", 1),
                row("D", 1),
                row("E", 1),
                row("F", 3),
                row("F", -3)
            )
        ).toMatchObject({
            customerCount: 6,
            top20Count: 2,
            remainingCount: 4,
            top20Revenue: 7,
            remainingRevenue: 3,
            top20RevenuePercent: 70,
            remainingRevenuePercent: 30,
            customersFor80Percent: 3
        });
    });

    it("compares the 80% threshold in exact decimal units", () => {
        expect(
            calculate(
                row("A", "0.3"),
                row("A", "-0.2"),
                row("A", "-0.1"),
                row("B", "0.8"),
                row("C", "0.2")
            )
        ).toMatchObject({ totalRevenue: 1, customersFor80Percent: 1 });
        expect(
            calculate(row("A", "0.799999"), row("B", "0.200001"))
                .customersFor80Percent
        ).toBe(2);
    });

    it.each([
        ["missing_customer_mapping", [row("A", 1)], {}],
        ["no_eligible_records", [], mapping],
        [
            "no_eligible_records",
            [row(null, 1), row("", 2), row("A", 10, false)],
            mapping
        ],
        [
            "negative_customer_revenue",
            [row("A", 500), row("B", 20), row("B", -30)],
            mapping
        ],
        ["non_positive_total_revenue", [row("A", 0)], mapping],
        [
            "non_positive_total_revenue",
            [row("A", 100), row("A", -100)],
            mapping
        ],
        ["non_positive_total_revenue", [row("A", -100)], mapping]
    ])("returns only an unavailable reason for %s", (reason, rows, columns) => {
        expect(calculateRevenueConcentration(rows, columns)).toEqual({
            status: "unavailable",
            reason
        });
    });

    it("requires prepared rows", () => {
        expect(() => calculateRevenueConcentration(null, mapping)).toThrow(
            TypeError
        );
    });
});
