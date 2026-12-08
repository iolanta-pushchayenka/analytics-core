import fs from "node:fs";
import assert from "node:assert/strict";
import Papa from "papaparse";
import {
    validateDataset,
    calculateRfm,
    runSegmentation,
    standardizeRfm,
    evaluateClusterCounts
} from "../src/index.js";

const csvPath = process.argv[2];

if (!csvPath) {
    throw new Error("Provide the path to the Sample Superstore CSV file");
}

const mapping = {
    date: "Order Date",
    amount: "Sales",
    customerId: "Customer ID",
    orderId: "Order ID"
};

const formats = {
    date: "DMY_SLASH",
    amount: "dot",
    twoDigitYearCentury: 2000
};

// Read and parse the original CSV file.
const csvContent = fs.readFileSync(csvPath, "utf8");

const parsed = Papa.parse(csvContent.replace(/^\uFEFF/, ""), {
    header: true,
    skipEmptyLines: true
});

assert.equal(parsed.errors.length, 0, "CSV must be parsed without errors");

const columns = parsed.meta.fields;
const rows = parsed.data;

// Prepare data using the existing analytics-core pipeline.
const prepared = validateDataset(rows, columns, mapping, formats);

// Calculate customer RFM features.
const result = calculateRfm(prepared.preparedRows, mapping);

// Calculate summary values for verification.
const totalOrders = result.customers.reduce(
    (sum, customer) => sum + customer.frequency,
    0
);

const totalMonetary = result.customers.reduce(
    (sum, customer) => sum + customer.monetary,
    0
);

const exampleCustomer = result.customers.find(
    (customer) => customer.customerId === "CG-12520"
);

// Print calculated results.
console.log("\nRFM — Sample Superstore");
console.log("------------------------");

console.log("Rows:", result.report.totalRows);
console.log("Eligible rows:", result.report.eligibleRows);
console.log("Excluded rows:", result.report.excludedRows);
console.log("Customers:", result.report.customerCount);
console.log("Orders:", totalOrders);
console.log("Monetary total:", totalMonetary.toFixed(4));
console.log("Reference date:", result.report.referenceDate);
console.log("Exclusions:", result.report.exclusions);
console.log("Example customer:", exampleCustomer);

// Compare the output against independently calculated values.
assert.equal(result.report.totalRows, 9994);
assert.equal(result.report.eligibleRows, 9994);
assert.equal(result.report.excludedRows, 0);
assert.equal(result.report.customerCount, 793);
assert.equal(totalOrders, 5009);
assert.equal(result.report.referenceDate, "2017-12-30");

assert.ok(
    Math.abs(totalMonetary - 2297200.8603) < 0.0001,
    "Total monetary value does not match"
);

assert.ok(exampleCustomer, "Example customer not found");
assert.equal(exampleCustomer.recency, 338);
assert.equal(exampleCustomer.frequency, 3);

assert.ok(
    Math.abs(exampleCustomer.monetary - 1148.78) < 0.0001,
    "Example customer monetary value does not match"
);

console.log("\nAll RFM checks passed.");

// Run the complete segmentation pipeline with three clusters.
const segmentation = runSegmentation(prepared.preparedRows, mapping, {
    k: 3,
    seed: 42,
    maxIterations: 100,
    tolerance: 1e-6
});

// Run again to check reproducibility.
const repeated = runSegmentation(prepared.preparedRows, mapping, {
    k: 3,
    seed: 42,
    maxIterations: 100,
    tolerance: 1e-6
});

// Calculate squared Euclidean distance.
function squaredDistance(first, second) {
    return first.reduce(
        (sum, value, index) => sum + (value - second[index]) ** 2,
        0
    );
}

// Verify cluster assignments against the returned centroids.
let incorrectAssignments = 0;

for (const customer of segmentation.customers) {
    const features = segmentation.featureNames.map((feature) => {
        const { mean, std } = segmentation.featureStatistics[feature];
        return std === 0 ? 0 : (customer[feature] - mean) / std;
    });

    const distances = segmentation.centroids.map((centroid) =>
        squaredDistance(features, centroid)
    );

    const assignedDistance = distances[customer.cluster];
    const minimumDistance = Math.min(...distances);

    if (assignedDistance > minimumDistance + 1e-8) {
        incorrectAssignments++;
    }
}

// Print clustering results.
console.log("\nK-means — Sample Superstore");
console.log("---------------------------");
console.log("Customers:", segmentation.customers.length);
console.log("K:", segmentation.settings.k);
console.log("Cluster sizes:", segmentation.clusterSizes);
console.log("Inertia:", segmentation.metrics.inertia);
console.log("Iterations:", segmentation.metrics.iterations);
console.log("Converged:", segmentation.metrics.converged);
console.log("Incorrect assignments:", incorrectAssignments);

// Check that all customers received a valid cluster.
assert.equal(segmentation.customers.length, 793);

assert.equal(
    segmentation.clusterSizes.reduce((sum, size) => sum + size, 0),
    793
);

assert.ok(
    segmentation.clusterSizes.every((size) => size > 0),
    "Every cluster must contain customers"
);

// Verify that the result is reproducible.
assert.deepEqual(segmentation, repeated);

// Verify returned assignments match the final centroids.
if (segmentation.metrics.converged) {
    assert.equal(
        incorrectAssignments,
        0,
        "Some customers are not assigned to their nearest centroid"
    );
}

console.log("\nAll segmentation checks passed.");

// Standardize the RFM data once for all K-means evaluations.
const standardized = standardizeRfm(result.customers);

// Compare clustering quality for K = 2, 3, 4 and 5.
const evaluation = evaluateClusterCounts(standardized.standardizedCustomers, {
    kValues: [2, 3, 4, 5],
    seed: 42,
    maxIterations: 100,
    tolerance: 1e-6
});

// Display the evaluation results.
console.log("\nK-means — Cluster Count Evaluation");
console.log("----------------------------------");

console.table(
    evaluation.evaluations.map((item) => ({
        K: item.k,
        Silhouette: item.silhouetteScore.toFixed(4),
        Inertia: item.inertia.toFixed(4),
        Iterations: item.iterations,
        Converged: item.converged,
        ClusterSizes: item.clusterSizes.join(", "),
        MinClusterPercent: item.minClusterPercentage.toFixed(2) + "%"
    }))
);

console.log("Recommended K:", evaluation.recommendedK);

// Verify that every K-means run produced valid results.
for (const item of evaluation.evaluations) {
    assert.equal(
        item.clusterSizes.reduce((sum, size) => sum + size, 0),
        793
    );

    assert.ok(Number.isFinite(item.silhouetteScore));
    assert.ok(item.silhouetteScore >= -1);
    assert.ok(item.silhouetteScore <= 1);
    assert.ok(Number.isFinite(item.inertia));
    assert.ok(item.inertia >= 0);
}

console.log("\nAll cluster evaluation checks passed.");

// Run customer segmentation with automatic K selection.
const automaticSegmentation = runSegmentation(prepared.preparedRows, mapping, {
    mode: "auto",
    seed: 42
});

// Run customer segmentation with manually selected K = 3.
const manualSegmentation = runSegmentation(prepared.preparedRows, mapping, {
    mode: "manual",
    k: 3,
    seed: 42
});

// Print business profiles for each segmentation mode.
function printSegmentProfiles(title, segmentationResult) {
    console.log(`\n${title}`);
    console.log("----------------------------------");
    console.log("Selected K:", segmentationResult.settings.k);
    console.log(
        "Silhouette Score:",
        segmentationResult.metrics.silhouetteScore.toFixed(4)
    );

    console.table(
        segmentationResult.profiles.map((profile) => ({
            Cluster: profile.cluster,
            Customers: profile.customerCount,
            Percentage: profile.percentage.toFixed(2) + "%",
            AvgRecency: profile.averageRecency.toFixed(2),
            AvgFrequency: profile.averageFrequency.toFixed(2),
            AvgMonetary: profile.averageMonetary.toFixed(2),
            TotalMonetary: profile.totalMonetary.toFixed(2)
        }))
    );
}

// Verify segment totals against the original RFM data.
function verifySegmentProfiles(segmentationResult) {
    const profiles = segmentationResult.profiles;

    const totalCustomers = profiles.reduce(
        (sum, profile) => sum + profile.customerCount,
        0
    );

    const totalSales = profiles.reduce(
        (sum, profile) => sum + profile.totalMonetary,
        0
    );

    assert.equal(totalCustomers, 793);

    assert.ok(
        Math.abs(totalSales - 2297200.8603) < 0.0001,
        "Segment sales totals do not match the dataset"
    );

    assert.ok(
        Math.abs(
            profiles.reduce((sum, profile) => sum + profile.percentage, 0) - 100
        ) < 1e-8,
        "Cluster percentages must total 100%"
    );

    assert.equal(profiles.length, segmentationResult.settings.k);
}

// Display and verify both modes.
printSegmentProfiles("Automatic K Selection", automaticSegmentation);
printSegmentProfiles("Manual K = 3", manualSegmentation);

verifySegmentProfiles(automaticSegmentation);
verifySegmentProfiles(manualSegmentation);

assert.equal(automaticSegmentation.settings.k, 2);
assert.equal(manualSegmentation.settings.k, 3);

assert.equal(automaticSegmentation.settings.mode, "auto");
assert.equal(manualSegmentation.settings.mode, "manual");

console.log("\nAll segment profile checks passed.");

// Display generated business interpretations for each cluster.
function printSegmentInterpretations(title, segmentationResult) {
    console.log(`\n${title}`);
    console.log("----------------------------------");

    console.table(
        segmentationResult.profiles.map((profile) => ({
            Cluster: profile.cluster,
            Label: profile.label,
            Customers: profile.customerCount,
            Recency: profile.relativeRfm.recency,
            Frequency: profile.relativeRfm.frequency,
            Monetary: profile.relativeRfm.monetary
        }))
    );

    for (const profile of segmentationResult.profiles) {
        console.log(`\nCluster ${profile.cluster}: ${profile.label}`);
        console.log(profile.description);
    }
}

// Verify that every segment has a valid interpretation.
function verifyInterpretations(segmentationResult) {
    for (const profile of segmentationResult.profiles) {
        assert.ok(profile.label);
        assert.ok(profile.description);

        for (const feature of ["recency", "frequency", "monetary"]) {
            assert.ok(
                ["low", "average", "high"].includes(
                    profile.relativeRfm[feature]
                )
            );
        }
    }
}

printSegmentInterpretations(
    "Automatic Segmentation Interpretations",
    automaticSegmentation
);

printSegmentInterpretations(
    "Manual Segmentation Interpretations",
    manualSegmentation
);

verifyInterpretations(automaticSegmentation);
verifyInterpretations(manualSegmentation);

console.log("\nAll interpretation checks passed.");

// Save verified, aggregated segmentation results for reproducibility.
// Original Customer IDs and individual customer records are not exported.
const experimentResults = {
    dataset: {
        name: "Sample Superstore",
        totalRows: result.report.totalRows,
        eligibleRows: result.report.eligibleRows,
        excludedRows: result.report.excludedRows,
        customers: result.report.customerCount,
        orders: totalOrders,
        totalMonetary,
        referenceDate: result.report.referenceDate,
        exclusions: result.report.exclusions
    },

    settings: {
        seed: 42,
        maxIterations: 100,
        tolerance: 1e-6,
        candidateK: [2, 3, 4, 5]
    },

    evaluation: {
        recommendedK: evaluation.recommendedK,
        candidates: evaluation.evaluations.map((item) => ({
            k: item.k,
            silhouetteScore: item.silhouetteScore,
            inertia: item.inertia,
            iterations: item.iterations,
            converged: item.converged,
            clusterSizes: item.clusterSizes,
            minClusterSize: item.minClusterSize,
            minClusterPercentage: item.minClusterPercentage
        }))
    },

    results: {
        automatic: summarizeSegmentation(automaticSegmentation),
        manual: summarizeSegmentation(manualSegmentation)
    }
};

// Export only aggregate metrics and segment profiles.
function summarizeSegmentation(segmentationResult) {
    return {
        settings: segmentationResult.settings,
        metrics: segmentationResult.metrics,
        clusterSizes: segmentationResult.clusterSizes,
        profiles: segmentationResult.profiles.map((profile) => ({
            cluster: profile.cluster,
            customerCount: profile.customerCount,
            percentage: profile.percentage,
            averageRecency: profile.averageRecency,
            averageFrequency: profile.averageFrequency,
            averageMonetary: profile.averageMonetary,
            totalMonetary: profile.totalMonetary,
            label: profile.label,
            description: profile.description,
            relativeRfm: profile.relativeRfm
        }))
    };
}

// Write the reproducible experiment summary.
const resultsDirectory = new URL("../experiments/results/", import.meta.url);
const outputFile = new URL("superstore-segmentation.json", resultsDirectory);

fs.mkdirSync(resultsDirectory, { recursive: true });

fs.writeFileSync(
    outputFile,
    JSON.stringify(experimentResults, null, 2) + "\n",
    "utf8"
);

console.log("\nExperiment JSON saved successfully.");
