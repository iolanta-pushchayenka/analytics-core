const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Convert a calendar date into numerical regression features.
 * Monday is the reference category for weekday encoding.
 */
export function buildDateFeatures(date, originDate) {
    // Require normalized YYYY-MM-DD dates.
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;

    if (
        typeof date !== "string" ||
        typeof originDate !== "string" ||
        !datePattern.test(date) ||
        !datePattern.test(originDate)
    ) {
        throw new Error("Invalid date for regression features");
    }

    const currentTimestamp = Date.parse(`${date}T00:00:00Z`);
    const originTimestamp = Date.parse(`${originDate}T00:00:00Z`);

    if (
        !Number.isFinite(currentTimestamp) ||
        !Number.isFinite(originTimestamp)
    ) {
        throw new Error("Invalid date for regression features");
    }

    // Reject nonexistent calendar dates.
    if (
        new Date(currentTimestamp).toISOString().slice(0, 10) !== date ||
        new Date(originTimestamp).toISOString().slice(0, 10) !== originDate
    ) {
        throw new Error("Invalid date for regression features");
    }

    // Count calendar days from the common origin.
    const timeIndex =
        (currentTimestamp - originTimestamp) / MILLISECONDS_PER_DAY;

    // JavaScript: Sunday = 0, Monday = 1, ..., Saturday = 6.
    const dayOfWeek = new Date(currentTimestamp).getUTCDay();

    // Six indicators: Tuesday, Wednesday, ..., Sunday.
    const weekdayFeatures = [2, 3, 4, 5, 6, 0].map((day) =>
        dayOfWeek === day ? 1 : 0
    );

    return [timeIndex, ...weekdayFeatures];
}

/**
 * Build a regression feature matrix and target vector.
 * Missing revenue observations are excluded, but calendar time is preserved.
 */
export function buildRegressionFeatures(series, originDate) {
    if (!Array.isArray(series)) {
        throw new Error("Time series must be an array");
    }

    const X = [];
    const y = [];
    const dates = [];

    for (const row of series) {
        // Skip dates without observed revenue.
        if (row.dailyRevenue === null) {
            continue;
        }

        // Reject values that cannot be used as regression targets.
        if (
            typeof row.dailyRevenue !== "number" ||
            !Number.isFinite(row.dailyRevenue)
        ) {
            throw new Error("Invalid regression target");
        }

        X.push(buildDateFeatures(row.date, originDate));
        y.push(row.dailyRevenue);
        dates.push(row.date);
    }

    return {
        X,
        y,
        dates
    };
}
