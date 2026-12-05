const DEFAULT_SEED = 42;
const DEFAULT_MAX_ITERATIONS = 100;
const DEFAULT_TOLERANCE = 1e-6;

// Create a reproducible pseudo-random number generator.
function createRandom(seed) {
    let state = seed >>> 0;

    return () => {
        state += 0x6d2b79f5;

        let value = state;
        value = Math.imul(value ^ (value >>> 15), value | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);

        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
}

// Calculate squared Euclidean distance between two points.
function squaredDistance(first, second) {
    return first.reduce(
        (sum, value, index) => sum + (value - second[index]) ** 2,
        0
    );
}

// Validate standardized customer features and algorithm settings.
function validateInput(customers, k, seed, maxIterations, tolerance) {
    if (!Array.isArray(customers) || customers.length < 2) {
        throw new Error("At least two customers are required");
    }

    const dimension = customers[0]?.features?.length;

    if (!Number.isInteger(dimension) || dimension === 0) {
        throw new Error("Customer features must be non-empty arrays");
    }

    const ids = new Set();

    for (const customer of customers) {
        if (
            typeof customer?.customerId !== "string" ||
            !customer.customerId.trim() ||
            ids.has(customer.customerId)
        ) {
            throw new Error("Customer IDs must be unique non-empty strings");
        }

        ids.add(customer.customerId);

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
    }

    if (!Number.isInteger(k) || k < 2 || k > customers.length) {
        throw new Error("K must be between 2 and the customer count");
    }

    if (!Number.isSafeInteger(seed) || seed < 0 || seed > 4294967295) {
        throw new Error("Seed must be an unsigned 32-bit integer");
    }

    if (!Number.isInteger(maxIterations) || maxIterations < 1) {
        throw new Error("maxIterations must be a positive integer");
    }

    if (!Number.isFinite(tolerance) || tolerance < 0) {
        throw new Error("Tolerance must be a non-negative number");
    }

    const uniquePoints = new Set(
        customers.map((customer) => JSON.stringify(customer.features))
    );

    if (uniquePoints.size < k) {
        throw new Error("Not enough distinct points for the selected K");
    }
}

// Initialize cluster centers using K-means++.
function initializeCentroids(points, k, random) {
    const centroids = [[...points[Math.floor(random() * points.length)]]];

    while (centroids.length < k) {
        const distances = points.map((point) =>
            Math.min(
                ...centroids.map((center) => squaredDistance(point, center))
            )
        );

        const total = distances.reduce((sum, distance) => sum + distance, 0);

        if (!Number.isFinite(total) || total <= 0) {
            throw new Error("Cannot initialize K-means centroids");
        }

        const threshold = random() * total;
        let accumulated = 0;
        let selectedIndex = -1;

        for (let index = 0; index < points.length; index++) {
            if (distances[index] <= 0) continue;

            accumulated += distances[index];

            if (accumulated > threshold) {
                selectedIndex = index;
                break;
            }
        }

        // Handle floating-point rounding near the end of the distribution.
        if (selectedIndex === -1) {
            selectedIndex = distances.findLastIndex((distance) => distance > 0);
        }

        centroids.push([...points[selectedIndex]]);
    }

    return centroids;
}

// Assign each point to its nearest centroid.
function assignPoints(points, centroids) {
    return points.map((point) => {
        let nearest = 0;
        let minimum = squaredDistance(point, centroids[0]);

        for (let index = 1; index < centroids.length; index++) {
            const distance = squaredDistance(point, centroids[index]);

            if (distance < minimum) {
                minimum = distance;
                nearest = index;
            }
        }

        return nearest;
    });
}

// Move a point from a populated cluster into each empty cluster.
function repairEmptyClusters(points, labels, centroids) {
    const counts = Array(centroids.length).fill(0);

    for (const label of labels) counts[label]++;

    for (let empty = 0; empty < counts.length; empty++) {
        if (counts[empty] !== 0) continue;

        let selectedIndex = -1;
        let maximumDistance = -1;

        for (let index = 0; index < points.length; index++) {
            const cluster = labels[index];

            if (counts[cluster] <= 1) continue;

            const distance = squaredDistance(points[index], centroids[cluster]);

            if (distance > maximumDistance) {
                maximumDistance = distance;
                selectedIndex = index;
            }
        }

        if (selectedIndex === -1) {
            throw new Error("Cannot repair an empty cluster");
        }

        counts[labels[selectedIndex]]--;
        labels[selectedIndex] = empty;
        counts[empty]++;
    }
}

// Recalculate each centroid as the mean of its assigned points.
function updateCentroids(points, labels, k) {
    const dimension = points[0].length;
    const sums = Array.from({ length: k }, () => Array(dimension).fill(0));
    const counts = Array(k).fill(0);

    for (let index = 0; index < points.length; index++) {
        const cluster = labels[index];
        counts[cluster]++;

        for (let feature = 0; feature < dimension; feature++) {
            sums[cluster][feature] += points[index][feature];
        }
    }

    return sums.map((sum, cluster) =>
        sum.map((value) => value / counts[cluster])
    );
}

// Run deterministic K-means clustering on standardized customers.
export function runKmeans(
    customers,
    {
        k = 3,
        seed = DEFAULT_SEED,
        maxIterations = DEFAULT_MAX_ITERATIONS,
        tolerance = DEFAULT_TOLERANCE
    } = {}
) {
    validateInput(customers, k, seed, maxIterations, tolerance);

    const points = customers.map((customer) => [...customer.features]);
    const random = createRandom(seed);

    let centroids = initializeCentroids(points, k, random);
    let previousLabels = null;
    let labels = [];
    let iterations = 0;
    let converged = false;

    for (let iteration = 0; iteration < maxIterations; iteration++) {
        labels = assignPoints(points, centroids);
        repairEmptyClusters(points, labels, centroids);

        const updatedCentroids = updateCentroids(points, labels, k);

        const maximumShift = Math.max(
            ...centroids.map((center, index) =>
                Math.sqrt(squaredDistance(center, updatedCentroids[index]))
            )
        );

        const assignmentsUnchanged =
            previousLabels !== null &&
            labels.every((label, index) => label === previousLabels[index]);

        centroids = updatedCentroids;
        iterations = iteration + 1;

        if (assignmentsUnchanged || maximumShift <= tolerance) {
            converged = true;
            break;
        }

        previousLabels = labels;
    }

    // Calculate within-cluster sum of squared distances (Inertia).
    const inertia = points.reduce(
        (sum, point, index) =>
            sum + squaredDistance(point, centroids[labels[index]]),
        0
    );

    return {
        assignments: customers.map((customer, index) => ({
            customerId: customer.customerId,
            cluster: labels[index]
        })),
        centroids,
        inertia,
        iterations,
        converged,
        k,
        seed
    };
}
