const SCALE = 1000000;

// Convert daily revenue into integer units for aggregation.
function toUnits(revenue) {
    if (!Number.isFinite(revenue)) {
        throw new Error("Daily revenue must be a finite number.");
    }

    const units = Math.round(revenue * SCALE);

    if (!Number.isSafeInteger(units)) {
        throw new Error("Daily revenue exceeds the supported numeric range.");
    }

    return BigInt(units);
}

// Extract calendar information from a normalized date.
function getCalendarParts(date) {
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        throw new Error("Expected a normalized date in YYYY-MM-DD format.");
    }

    const [year, month, day] = date.split("-").map(Number);
    const timestamp = Date.UTC(year, month - 1, day);
    const parsedDate = new Date(timestamp);

    if (
        parsedDate.getUTCFullYear() !== year ||
        parsedDate.getUTCMonth() + 1 !== month ||
        parsedDate.getUTCDate() !== day
    ) {
        throw new Error("Invalid calendar date.");
    }

    // Convert Sunday-first indexing into Monday-first indexing.
    const weekdayIndex = (parsedDate.getUTCDay() + 6) % 7;

    return { year, month, weekdayIndex };
}

// Aggregate observed daily revenue by year, month and weekday.
export function calculateSalesPerformanceHeatmap(dailySales) {
    if (!Array.isArray(dailySales)) {
        throw new TypeError("Daily sales must be an array.");
    }

    const groups = new Map();
    const seenDates = new Set();

    for (const point of dailySales) {
        const { date, revenue } = point;
        const { year, month, weekdayIndex } = getCalendarParts(date);

        if (seenDates.has(date)) {
            throw new Error("Daily sales must contain unique dates.");
        }

        seenDates.add(date);

        const key = `${year}-${month}-${weekdayIndex}`;
        const existing = groups.get(key) ?? {
            year,
            month,
            weekdayIndex,
            totalUnits: 0n,
            daysCount: 0
        };

        existing.totalUnits += toUnits(revenue);
        existing.daysCount += 1;

        groups.set(key, existing);
    }

    // Return only observed combinations in chronological order.
    return [...groups.values()]
        .sort(
            (a, b) =>
                a.year - b.year ||
                a.month - b.month ||
                a.weekdayIndex - b.weekdayIndex
        )
        .map(({ year, month, weekdayIndex, totalUnits, daysCount }) => {
            const totalRevenue = Number(totalUnits) / SCALE;

            return {
                year,
                month,
                weekdayIndex,
                totalRevenue,
                averageRevenue:
                    Math.round((totalRevenue / daysCount) * SCALE) / SCALE,
                daysCount
            };
        });
}
