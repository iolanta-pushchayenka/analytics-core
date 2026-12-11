// Aggregate valid sales amounts by calendar day.
export function calculateDailySales(rows) {
    const dailyTotals = new Map();

    for (const row of rows) {
        const date = row.date;

        const negative = row.amount.startsWith("-");
        const [integer, fraction = ""] = row.amount
            .replace(/^-/, "")
            .split(".");

        const units =
            BigInt(integer) * 1000000n + BigInt(fraction.padEnd(6, "0"));

        const amountUnits = negative ? -units : units;

        dailyTotals.set(date, (dailyTotals.get(date) ?? 0n) + amountUnits);
    }

    return [...dailyTotals.entries()]
        .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
        .map(([date, total]) => ({
            date,
            revenue: Number(total) / 1000000
        }));
}
