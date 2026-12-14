import { SCALE, toUnits } from "./salesUnits.js";

// Group sales by product category.
export function calculateSalesByCategory(rows) {
    const categoryTotals = new Map();

    for (const row of rows) {
        const category = row.category?.trim();

        if (!category || row.amount == null) {
            continue;
        }

        const amount = toUnits(row.amount);

        categoryTotals.set(
            category,
            (categoryTotals.get(category) ?? 0n) + amount
        );
    }

    return [...categoryTotals.entries()]
        .sort(([categoryA], [categoryB]) => categoryA.localeCompare(categoryB))
        .map(([category, total]) => ({
            category,
            revenue: Number(total) / Number(SCALE)
        }));
}
