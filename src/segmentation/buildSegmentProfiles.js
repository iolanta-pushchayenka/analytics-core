// Calculate business profiles for the clusters returned by K-means.
export function buildSegmentProfiles(customers, k) {
    if (!Array.isArray(customers) || customers.length === 0) {
        throw new Error("Segmented customers must be a non-empty array");
    }

    if (!Number.isInteger(k) || k < 2 || k > customers.length) {
        throw new Error("Invalid cluster count");
    }

    const customerIds = new Set();

    // Initialize one profile for each cluster.
    const profiles = Array.from({ length: k }, (_, cluster) => ({
        cluster,
        customerCount: 0,
        totalRecency: 0,
        totalFrequency: 0,
        totalMonetary: 0
    }));

    // Validate customers and aggregate their original RFM values.
    for (const customer of customers) {
        if (
            typeof customer?.customerId !== "string" ||
            !customer.customerId.trim() ||
            customerIds.has(customer.customerId)
        ) {
            throw new Error("Customer IDs must be unique non-empty strings");
        }

        customerIds.add(customer.customerId);

        if (
            !Number.isInteger(customer.cluster) ||
            customer.cluster < 0 ||
            customer.cluster >= k
        ) {
            throw new Error("Invalid customer cluster");
        }

        if (
            !Number.isInteger(customer.recency) ||
            customer.recency < 0 ||
            !Number.isInteger(customer.frequency) ||
            customer.frequency < 1 ||
            !Number.isFinite(customer.monetary) ||
            customer.monetary <= 0
        ) {
            throw new Error("Invalid customer RFM values");
        }

        const profile = profiles[customer.cluster];

        profile.customerCount++;
        profile.totalRecency += customer.recency;
        profile.totalFrequency += customer.frequency;
        profile.totalMonetary += customer.monetary;
    }

    // Convert accumulated values into readable segment statistics.
    return profiles.map((profile) => {
        if (profile.customerCount === 0) {
            throw new Error("Empty clusters cannot be profiled");
        }

        return {
            cluster: profile.cluster,
            customerCount: profile.customerCount,
            percentage: (profile.customerCount / customers.length) * 100,
            averageRecency: profile.totalRecency / profile.customerCount,
            averageFrequency: profile.totalFrequency / profile.customerCount,
            averageMonetary: profile.totalMonetary / profile.customerCount,
            totalMonetary: profile.totalMonetary
        };
    });
}
