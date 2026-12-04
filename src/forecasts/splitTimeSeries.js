/**
 * Split a chronological daily series into train,
 * validation and test subsets without shuffling.
 */
export function splitTimeSeries(series) {
    if (!Array.isArray(series)) {
        throw new Error("Time series must be an array");
    }

    if (series.length === 0) {
        throw new Error("Time series cannot be empty");
    }

    // Ensure dates are strictly increasing to prevent data leakage.
    for (let i = 1; i < series.length; i++) {
        if (series[i].date <= series[i - 1].date) {
            throw new Error(
                "Time series must be sorted chronologically without duplicate dates"
            );
        }
    }

    const total = series.length;

    // Calculate split boundaries.
    const trainEnd = Math.floor(total * 0.7);
    const validationEnd = trainEnd + Math.floor(total * 0.15);

    // Ensure validation and test can contain a full forecast horizon.
    const forecastHorizon = 7;

    const validationSize = validationEnd - trainEnd;
    const testSize = total - validationEnd;

    if (validationSize < forecastHorizon || testSize < forecastHorizon) {
        throw new Error(
            "Time series is too short for a 7-day forecast evaluation"
        );
    }

    // Keep the original chronological order.
    const train = series.slice(0, trainEnd);
    const validation = series.slice(trainEnd, validationEnd);
    const test = series.slice(validationEnd);

    return {
        train,
        validation,
        test
    };
}
