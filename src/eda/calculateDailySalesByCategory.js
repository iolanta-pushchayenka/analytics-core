import { calculateSalesByCategory } from "./calculateSalesByCategory.js";

// Group normalized sales by calendar day and reuse the exact category totals.
export function calculateDailySalesByCategory(rows) {
    const rowsByDay = new Map();

    for (const row of rows) {
        if (
            typeof row?.date !== "string" ||
            !/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(row.date)
        ) {
            continue;
        }

        if (!rowsByDay.has(row.date)) {
            rowsByDay.set(row.date, []);
        }

        rowsByDay.get(row.date).push(row);
    }

    return [...rowsByDay.entries()]
        .sort(([firstDay], [secondDay]) => firstDay.localeCompare(secondDay))
        .flatMap(([date, dayRows]) =>
            calculateSalesByCategory(dayRows).map(({ category, revenue }) => ({
                date,
                category,
                revenue
            }))
        );
}
