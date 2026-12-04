/**
 * Build a continuous calendar series from aggregated daily revenue.
 * Missing dates are treated as unknown, not zero revenue.
 */
export function prepareDailySeries(dailyRevenue) {
    if (!Array.isArray(dailyRevenue)) {
        throw new Error("Daily revenue must be an array");
    }

    if (dailyRevenue.length === 0) {
        return {
            series: [],
            summary: {
                totalDays: 0,
                observedDays: 0,
                missingDays: 0,
                missingPercentage: 0
            }
        };
    }

    // Reject invalid dates, revenue values and duplicate dates.
    const seenDates = new Set();

    for (const row of dailyRevenue) {
        if (
            typeof row?.date !== "string" ||
            !/^\d{4}-\d{2}-\d{2}$/.test(row.date)
        ) {
            throw new Error("Invalid date format");
        }

        const parsedDate = new Date(`${row.date}T00:00:00Z`);

        if (
            Number.isNaN(parsedDate.getTime()) ||
            parsedDate.toISOString().slice(0, 10) !== row.date
        ) {
            throw new Error("Invalid calendar date");
        }

        if (seenDates.has(row.date)) {
            throw new Error("Duplicate date in daily revenue");
        }

        seenDates.add(row.date);

        if (
            typeof row.dailyRevenue !== "number" ||
            !Number.isFinite(row.dailyRevenue)
        ) {
            throw new Error("Invalid daily revenue value");
        }
    }

    // Sort a copy without changing the original input.
    const sorted = [...dailyRevenue].sort((a, b) =>
        a.date.localeCompare(b.date)
    );

    // Determine the observed date range.
    const startDate = sorted[0].date;
    const endDate = sorted[sorted.length - 1].date;

    // Create a lookup for observed daily revenue.
    const revenueByDate = new Map(
        sorted.map((row) => [row.date, row.dailyRevenue])
    );

    // Generate every calendar day between the observed boundaries.
    const series = [];

    const currentDate = new Date(`${startDate}T00:00:00Z`);
    const lastDate = new Date(`${endDate}T00:00:00Z`);

    while (currentDate <= lastDate) {
        const date = currentDate.toISOString().slice(0, 10);

        const hasTransactions = revenueByDate.has(date);

        series.push({
            date,
            dailyRevenue: hasTransactions ? revenueByDate.get(date) : null,
            hasTransactions
        });

        // Move to the next calendar day in UTC.
        currentDate.setUTCDate(currentDate.getUTCDate() + 1);
    }

    // Summarize calendar coverage for the forecasting pipeline.
    const totalDays = series.length;
    const observedDays = dailyRevenue.length;
    const missingDays = totalDays - observedDays;

    const missingPercentage =
        totalDays === 0 ? 0 : (missingDays / totalDays) * 100;

    return {
        series,
        summary: {
            totalDays,
            observedDays,
            missingDays,
            missingPercentage
        }
    };
}
