import { SCALE, toUnits } from "./salesUnits.js";

/**
 * Uses validateDataset().preparedRows and the original column mapping.
 * Only dated, customer-linked sales contribute. Percentages use a 0-100 scale.
 */
export function calculateRevenueConcentration(preparedRows, mapping) {
    if (!Array.isArray(preparedRows)) {
        throw new TypeError("Prepared rows must be an array");
    }
    if (!mapping?.customerId) {
        return { status: "unavailable", reason: "missing_customer_mapping" };
    }

    const totals = new Map();
    for (const row of preparedRows) {
        if (!row.validForSales || !row.customerId) continue;
        const previous = totals.get(row.customerId) ?? 0n;
        totals.set(row.customerId, previous + toUnits(row.amount));
    }

    if (!totals.size) {
        return { status: "unavailable", reason: "no_eligible_records" };
    }

    // Check net balances only after all purchases and returns are included.
    const ranked = [...totals.values()];
    const total = ranked.reduce((sum, amount) => sum + amount, 0n);
    if (total <= 0n) {
        return { status: "unavailable", reason: "non_positive_total_revenue" };
    }
    if (ranked.some((amount) => amount < 0n)) {
        return { status: "unavailable", reason: "negative_customer_revenue" };
    }

    ranked.sort((a, b) => (a > b ? -1 : a < b ? 1 : 0));
    const customerCount = ranked.length;
    const top20Count = Math.ceil(customerCount / 5);
    const top = ranked
        .slice(0, top20Count)
        .reduce((sum, amount) => sum + amount, 0n);
    const remaining = total - top;

    // Compare integer units against 4/5 of revenue without rounding.
    let revenue = 0n;
    let customersFor80Percent = 0;
    while (revenue * 5n < total * 4n) {
        revenue += ranked[customersFor80Percent];
        customersFor80Percent++;
    }

    return {
        status: "available",
        reason: null,
        customerCount,
        top20Count,
        remainingCount: customerCount - top20Count,
        top20Revenue: Number(top) / Number(SCALE),
        remainingRevenue: Number(remaining) / Number(SCALE),
        totalRevenue: Number(total) / Number(SCALE),
        top20RevenuePercent: Number(top * 100n) / Number(total),
        remainingRevenuePercent: Number(remaining * 100n) / Number(total),
        customersFor80Percent
    };
}
