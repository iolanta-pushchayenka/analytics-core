const RFM_FEATURES = ["recency", "frequency", "monetary"];

// Calculate population mean and standard deviation.
function calculateFeatureStatistics(values) {
    const count = values.length;

    const mean = values.reduce((sum, value) => sum + value, 0) / count;

    const variance =
        values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / count;

    return {
        mean,
        std: Math.sqrt(variance)
    };
}

// Standardize customer RFM features using Z-score.
export function standardizeRfm(customers) {
    if (!Array.isArray(customers) || customers.length === 0) {
        throw new Error("RFM customers must be a non-empty array");
    }

    const customerIds = new Set();

    // Validate customer identifiers and numerical features.
    for (const customer of customers) {
        if (
            !customer ||
            typeof customer.customerId !== "string" ||
            !customer.customerId.trim()
        ) {
            throw new Error("Each customer must have a valid ID");
        }

        if (customerIds.has(customer.customerId)) {
            throw new Error("Duplicate customer ID");
        }

        customerIds.add(customer.customerId);

        for (const feature of RFM_FEATURES) {
            if (
                typeof customer[feature] !== "number" ||
                !Number.isFinite(customer[feature]) ||
                customer[feature] < 0
            ) {
                throw new Error(`Invalid RFM feature: ${feature}`);
            }
        }
    }

    // Calculate statistics independently for each feature.
    const statistics = {};

    for (const feature of RFM_FEATURES) {
        const values = customers.map((customer) => customer[feature]);

        statistics[feature] = calculateFeatureStatistics(values);
    }

    // Transform RFM values without modifying original data.
    const standardizedCustomers = customers.map((customer) => {
        const features = RFM_FEATURES.map((feature) => {
            const { mean, std } = statistics[feature];

            // A constant feature contains no clustering information.
            if (std === 0) {
                return 0;
            }

            return (customer[feature] - mean) / std;
        });

        return {
            customerId: customer.customerId,
            features
        };
    });

    return {
        standardizedCustomers,
        featureNames: [...RFM_FEATURES],
        statistics
    };
}
