const ZERO_TOLERANCE = 1e-12;

// Calculate Euclidean distance between two feature vectors.
function euclideanDistance(first, second) {
    let sum = 0;

    for (let index = 0; index < first.length; index++) {
        sum += (first[index] - second[index]) ** 2;
    }

    return Math.sqrt(sum);
}

// Validate points and their cluster assignments.
function validateInput(customers, assignments) {
    if (
        !Array.isArray(customers) ||
        !Array.isArray(assignments) ||
        customers.length !== assignments.length ||
        customers.length < 2
    ) {
        throw new Error("Customers and assignments must have matching lengths");
    }

    const dimension = customers[0]?.features?.length;
    const customerIds = new Set();
    const clusters = new Set();

    if (!Number.isInteger(dimension) || dimension < 1) {
        throw new Error("Customer features must be non-empty arrays");
    }

    for (let index = 0; index < customers.length; index++) {
        const customer = customers[index];
        const assignment = assignments[index];

        if (
            typeof customer?.customerId !== "string" ||
            !customer.customerId.trim() ||
            customerIds.has(customer.customerId)
        ) {
            throw new Error("Customer IDs must be unique non-empty strings");
        }

        customerIds.add(customer.customerId);

        if (
            !Array.isArray(customer.features) ||
            customer.features.length !== dimension ||
            customer.features.some(
                (value) => typeof value !== "number" || !Number.isFinite(value)
            )
        ) {
            throw new Error(
                "All customer features must be finite and equal-sized"
            );
        }

        if (
            assignment?.customerId !== customer.customerId ||
            !Number.isInteger(assignment.cluster) ||
            assignment.cluster < 0
        ) {
            throw new Error("Invalid cluster assignment");
        }

        clusters.add(assignment.cluster);
    }

    if (clusters.size < 2) {
        throw new Error("At least two clusters are required");
    }
}

// Calculate mean Silhouette Score for all assigned customers.
export function calculateSilhouetteScore(customers, assignments) {
    validateInput(customers, assignments);

    const groups = new Map();

    // Group customer indices by their assigned cluster.
    for (let index = 0; index < assignments.length; index++) {
        const cluster = assignments[index].cluster;

        if (!groups.has(cluster)) {
            groups.set(cluster, []);
        }

        groups.get(cluster).push(index);
    }

    const customerScores = [];

    // Calculate silhouette for each customer.
    for (let index = 0; index < customers.length; index++) {
        const cluster = assignments[index].cluster;
        const ownGroup = groups.get(cluster);

        // Silhouette for a singleton cluster is defined as zero.
        if (ownGroup.length === 1) {
            customerScores.push({
                customerId: customers[index].customerId,
                cluster,
                score: 0
            });

            continue;
        }

        const distanceSums = new Map();

        for (const groupId of groups.keys()) {
            distanceSums.set(groupId, 0);
        }

        // Accumulate distances to customers in every cluster.
        for (let other = 0; other < customers.length; other++) {
            if (other === index) continue;

            const otherCluster = assignments[other].cluster;
            const distance = euclideanDistance(
                customers[index].features,
                customers[other].features
            );

            distanceSums.set(
                otherCluster,
                distanceSums.get(otherCluster) + distance
            );
        }

        // Average distance within the current cluster.
        const a = distanceSums.get(cluster) / (ownGroup.length - 1);

        // Lowest average distance to another cluster.
        let b = Infinity;

        for (const [otherCluster, indices] of groups) {
            if (otherCluster === cluster) continue;

            const average = distanceSums.get(otherCluster) / indices.length;
            b = Math.min(b, average);
        }

        const denominator = Math.max(a, b);

        const score = denominator <= ZERO_TOLERANCE ? 0 : (b - a) / denominator;

        customerScores.push({
            customerId: customers[index].customerId,
            cluster,
            score
        });
    }

    // Calculate the average score across all customers.
    const score =
        customerScores.reduce((sum, item) => sum + item.score, 0) /
        customerScores.length;

    // Calculate the average score for each cluster.
    const perCluster = [...groups.entries()]
        .sort(([first], [second]) => first - second)
        .map(([cluster, indices]) => ({
            cluster,
            size: indices.length,
            score:
                indices.reduce(
                    (sum, index) => sum + customerScores[index].score,
                    0
                ) / indices.length
        }));

    return {
        score,
        perCluster,
        customerScores
    };
}
