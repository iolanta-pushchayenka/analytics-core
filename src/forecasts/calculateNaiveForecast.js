import { buildDateFeatures } from "./buildRegressionFeatures.js";

/**
 * Generate a naïve forecast using the last observed daily revenue.
 * Missing values are ignored, not interpreted as zero.
 */
export function calculateNaiveForecast(history, dates) {
    if (!Array.isArray(history) || history.length === 0) {
        throw new Error("Forecast history must be a non-empty array");
    }

    if (!Array.isArray(dates)) {
        throw new Error("Forecast dates must be an array");
    }

    // Validate history dates and their chronological order.
    for (let i = 0; i < history.length; i++) {
        const date = history[i]?.date;

        buildDateFeatures(date, date);

        if (i > 0 && date <= history[i - 1].date) {
            throw new Error("Forecast history must be sorted by date");
        }
    }

    const lastHistoryDate = history[history.length - 1].date;

    // Forecast dates must be strictly after the known history.
    for (let i = 0; i < dates.length; i++) {
        const date = dates[i];

        buildDateFeatures(date, date);

        if (date <= lastHistoryDate) {
            throw new Error("Forecast dates must be after history");
        }

        if (i > 0 && date <= dates[i - 1]) {
            throw new Error("Forecast dates must be sorted by date");
        }
    }

    // Find the last available observation.
    let lastObservedRevenue = null;

    for (let i = history.length - 1; i >= 0; i--) {
        const revenue = history[i]?.dailyRevenue;

        if (revenue !== null && revenue !== undefined) {
            if (!Number.isFinite(revenue)) {
                throw new Error("Invalid observed revenue");
            }

            lastObservedRevenue = revenue;
            break;
        }
    }

    if (lastObservedRevenue === null) {
        throw new Error("No observed revenue available");
    }

    // Repeat the last observed value for all requested dates.
    return dates.map((date) => ({
        date,
        predictedRevenue: lastObservedRevenue
    }));
}
