const DEVIATION_THRESHOLD = 0.1;

// Compare a segment value with the overall customer average.
function compareWithAverage(value, average) {
    if (average === 0) {
        return value === 0 ? "average" : "high";
    }

    if (value > average * (1 + DEVIATION_THRESHOLD)) {
        return "high";
    }

    if (value < average * (1 - DEVIATION_THRESHOLD)) {
        return "low";
    }

    return "average";
}

// Select a short segment name based on its RFM characteristics.
function getSegmentLabel(recency, frequency, monetary) {
    if (recency === "low" && frequency === "high" && monetary === "high") {
        return "High-value active customers";
    }

    if (recency === "high" && frequency === "low") {
        return "Less active customers";
    }

    if (recency === "high") {
        return "Customers with older purchases";
    }

    if (recency === "low" && monetary === "low") {
        return "Recent lower-spending customers";
    }

    if (recency === "low" && frequency === "high") {
        return "Active customers";
    }

    if (monetary === "high") {
        return "Higher-spending customers";
    }

    return "Customer group";
}

// Convert relative RFM characteristics into a readable description.
function getSegmentDescription(recency, frequency, monetary) {
    const recencyText = {
        low: "More recent purchases",
        average: "Purchase recency close to the average",
        high: "Older last purchases"
    };

    const frequencyText = {
        low: "lower order frequency",
        average: "order frequency close to the average",
        high: "higher order frequency"
    };

    const monetaryText = {
        low: "lower historical spending",
        average: "historical spending close to the average",
        high: "higher historical spending"
    };

    return (
        `${recencyText[recency]}, ` +
        `${frequencyText[frequency]}, and ` +
        `${monetaryText[monetary]} compared with the overall customer average.`
    );
}

// Validate the calculated business profiles.
function validateProfiles(profiles) {
    if (!Array.isArray(profiles) || profiles.length < 2) {
        throw new Error("At least two segment profiles are required");
    }

    const clusters = new Set();

    for (const profile of profiles) {
        if (
            !profile ||
            !Number.isInteger(profile.cluster) ||
            profile.cluster < 0 ||
            clusters.has(profile.cluster)
        ) {
            throw new Error("Invalid or duplicate cluster ID");
        }

        clusters.add(profile.cluster);

        if (
            !Number.isInteger(profile.customerCount) ||
            profile.customerCount < 1 ||
            !Number.isFinite(profile.averageRecency) ||
            profile.averageRecency < 0 ||
            !Number.isFinite(profile.averageFrequency) ||
            profile.averageFrequency < 1 ||
            !Number.isFinite(profile.averageMonetary) ||
            profile.averageMonetary <= 0
        ) {
            throw new Error("Invalid segment profile values");
        }
    }
}

// Generate deterministic descriptions using original RFM statistics.
export function interpretSegments(profiles) {
    validateProfiles(profiles);

    const totalCustomers = profiles.reduce(
        (sum, profile) => sum + profile.customerCount,
        0
    );

    // Calculate customer-weighted averages across all clusters.
    const averages = {
        recency: 0,
        frequency: 0,
        monetary: 0
    };

    for (const profile of profiles) {
        const weight = profile.customerCount / totalCustomers;

        averages.recency += profile.averageRecency * weight;
        averages.frequency += profile.averageFrequency * weight;
        averages.monetary += profile.averageMonetary * weight;
    }

    // Describe each cluster relative to the overall customer average.
    const interpretations = profiles.map((profile) => {
        const recency = compareWithAverage(
            profile.averageRecency,
            averages.recency
        );

        const frequency = compareWithAverage(
            profile.averageFrequency,
            averages.frequency
        );

        const monetary = compareWithAverage(
            profile.averageMonetary,
            averages.monetary
        );

        return {
            cluster: profile.cluster,
            label: getSegmentLabel(recency, frequency, monetary),
            description: getSegmentDescription(recency, frequency, monetary),
            relativeRfm: {
                recency,
                frequency,
                monetary
            }
        };
    });

    return {
        averages,
        interpretations
    };
}
