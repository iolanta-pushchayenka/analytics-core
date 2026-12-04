/**
 * Aggregate prepared sales records by calendar date.
 * Input rows must already be selected by dailySalesTrends.
 */
export function calculateDailyRevenue(rows) {
    const dailyTotals = new Map();

    for (const row of rows) {
        const date = row.date;

        const negative = row.amount.startsWith("-");
        const [integer, fraction = ""] = row.amount
            .replace(/^-/, "")
            .split(".");

        // Convert the decimal amount to integer units for exact summation.
        const units =
            BigInt(integer) * 1000000n + BigInt(fraction.padEnd(6, "0"));

        const amountUnits = negative ? -units : units;

        dailyTotals.set(date, (dailyTotals.get(date) ?? 0n) + amountUnits);
    }

    return [...dailyTotals.entries()]
        .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
        .map(([date, total]) => ({
            date,
            dailyRevenue: Number(total) / 1000000
        }));
}
