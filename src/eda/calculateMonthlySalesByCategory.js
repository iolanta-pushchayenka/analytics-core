import { calculateSalesByCategory } from "./calculateSalesByCategory.js";

// Group normalized sales by calendar month and reuse the exact category totals.
export function calculateMonthlySalesByCategory(rows) {
    const rowsByMonth = new Map();

    for (const row of rows) {
        if (
            typeof row?.date !== "string" ||
            !/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(row.date)
        ) {
            continue;
        }

        const month = row.date.slice(0, 7);

        if (!rowsByMonth.has(month)) {
            rowsByMonth.set(month, []);
        }

        rowsByMonth.get(month).push(row);
    }

    return [...rowsByMonth.entries()]
        .sort(([firstMonth], [secondMonth]) =>
            firstMonth.localeCompare(secondMonth)
        )
        .flatMap(([month, monthRows]) =>
            calculateSalesByCategory(monthRows).map(
                ({ category, revenue }) => ({
                    month,
                    category,
                    revenue
                })
            )
        );
}
