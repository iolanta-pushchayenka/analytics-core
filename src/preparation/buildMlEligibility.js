import {
    prepareForecastData,
    splitForecastData
} from "../forecasts/runForecast.js";

import { calculateRfm } from "../segmentation/calculateRfm.js";

// Build a consistent eligibility result for an ML operation.
function createEligibility(status, reason = null, details = {}) {
    return {
        status,
        reason,
        ...details
    };
}

// Check whether the dataset supports seven-day sales forecasting.
function checkForecastEligibility(preparedRows) {
    const eligibleRows = preparedRows.filter((row) => row.validForSales);

    if (eligibleRows.length === 0) {
        return createEligibility("unavailable", "no_eligible_records", {
            eligibleCount: 0,
            excludedCount: preparedRows.length
        });
    }

    try {
        // Use the actual forecasting preparation and split rules.
        const { series } = prepareForecastData(eligibleRows);

        const split = splitForecastData(series);

        return createEligibility("available", null, {
            eligibleCount: eligibleRows.length,
            excludedCount: preparedRows.length - eligibleRows.length,
            dailyObservations: series.length,
            trainDays: split.train.length,
            validationDays: split.validation.length,
            testDays: split.test.length
        });
    } catch {
        return createEligibility("unavailable", "forecast_preparation_failed", {
            eligibleCount: eligibleRows.length,
            excludedCount: preparedRows.length - eligibleRows.length
        });
    }
}

// Check whether the dataset supports RFM-based K-means segmentation.
function checkSegmentationEligibility(preparedRows, mapping) {
    if (!mapping.customerId || !mapping.orderId) {
        return createEligibility("unavailable", "unmapped_required_fields", {
            unmappedFields: ["customerId", "orderId"].filter(
                (field) => !mapping[field]
            ),
            eligibleCount: 0,
            excludedCount: preparedRows.length
        });
    }

    let rfm;

    try {
        // Apply the same customer filtering as the actual RFM pipeline.
        rfm = calculateRfm(preparedRows, mapping);
    } catch (error) {
        if (error.message !== "No eligible purchase records for RFM analysis") {
            throw error;
        }

        return createEligibility("unavailable", "no_eligible_purchases", {
            eligibleCount: 0,
            excludedCount: preparedRows.length
        });
    }

    const customers = rfm.customers;

    if (customers.length < 2) {
        return createEligibility("unavailable", "insufficient_customers", {
            eligibleCount: rfm.report.eligibleRows,
            excludedCount: rfm.report.excludedRows,
            customerCount: customers.length
        });
    }

    // K-means requires distinct RFM feature vectors.
    const distinctFeatures = new Set(
        customers.map((customer) =>
            JSON.stringify([
                customer.recency,
                customer.frequency,
                customer.monetary
            ])
        )
    );

    if (distinctFeatures.size < 2) {
        return createEligibility(
            "unavailable",
            "insufficient_distinct_customers",
            {
                eligibleCount: rfm.report.eligibleRows,
                excludedCount: rfm.report.excludedRows,
                customerCount: customers.length
            }
        );
    }

    return createEligibility("available", null, {
        eligibleCount: rfm.report.eligibleRows,
        excludedCount: rfm.report.excludedRows,
        customerCount: customers.length,
        distinctFeatureCount: distinctFeatures.size
    });
}

// Evaluate the dataset for all supported ML operations.
export function buildMlEligibility(preparedRows, mapping) {
    return {
        salesForecasting: checkForecastEligibility(preparedRows),
        customerSegmentation: checkSegmentationEligibility(
            preparedRows,
            mapping
        )
    };
}
