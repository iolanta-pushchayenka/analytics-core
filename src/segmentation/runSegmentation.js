import { calculateRfm } from "./calculateRfm.js";
import { standardizeRfm } from "./standardizeRfm.js";
import { runKmeans } from "./runKmeans.js";
import { evaluateClusterCounts } from "./evaluateClusterCounts.js";
import { calculateSilhouetteScore } from "./calculateSilhouetteScore.js";
import { buildSegmentProfiles } from "./buildSegmentProfiles.js";
import { interpretSegments } from "./interpretSegments.js";

const DEFAULT_K_VALUES = [2, 3, 4, 5];

// Run RFM-based customer segmentation with automatic or manual K.
export function runSegmentation(preparedRows, mapping, options = {}) {
    const { k, seed = 42, maxIterations = 100, tolerance = 1e-6 } = options;

    // Preserve compatibility with existing calls that provide K.
    const mode = options.mode ?? (k === undefined ? "auto" : "manual");

    if (!["auto", "manual"].includes(mode)) {
        throw new Error("Segmentation mode must be auto or manual");
    }

    if (mode === "auto" && k !== undefined) {
        throw new Error("K cannot be provided in automatic mode");
    }

    if (mode === "manual" && !DEFAULT_K_VALUES.includes(k)) {
        throw new Error("Manual K must be between 2 and 5");
    }

    // Calculate customer purchasing behavior.
    const rfm = calculateRfm(preparedRows, mapping);

    // Standardize RFM before calculating Euclidean distances.
    const standardized = standardizeRfm(rfm.customers);
    const standardizedCustomers = standardized.standardizedCustomers;

    let selectedK = k;
    let evaluation = null;

    // Automatically select K using Silhouette Score.
    if (mode === "auto") {
        const kValues = DEFAULT_K_VALUES.filter(
            (value) => value <= standardizedCustomers.length
        );

        if (kValues.length === 0) {
            throw new Error("At least two customers are required");
        }

        evaluation = evaluateClusterCounts(standardizedCustomers, {
            kValues,
            seed,
            maxIterations,
            tolerance
        });

        selectedK = evaluation.recommendedK;

        if (selectedK === null) {
            throw new Error("No converged K-means solution found");
        }
    }

    // Run K-means with the selected number of clusters.
    const clustering = runKmeans(standardizedCustomers, {
        k: selectedK,
        seed,
        maxIterations,
        tolerance
    });

    // Attach cluster numbers to original RFM values.
    const customers = rfm.customers.map((customer, index) => ({
        ...customer,
        cluster: clustering.assignments[index].cluster
    }));

    // Calculate cluster quality using standardized RFM.
    const silhouette = calculateSilhouetteScore(
        standardizedCustomers,
        clustering.assignments
    );

    // Calculate business profiles using original RFM values.
    const profiles = buildSegmentProfiles(customers, selectedK);

    // Generate readable descriptions for each customer segment.
    const interpretation = interpretSegments(profiles);

    return {
        customers,
        clusterSizes: profiles.map((profile) => profile.customerCount),
        profiles: profiles.map((profile) => {
            const details = interpretation.interpretations.find(
                (item) => item.cluster === profile.cluster
            );

            return {
                ...profile,
                label: details.label,
                description: details.description,
                relativeRfm: details.relativeRfm
            };
        }),
        centroids: clustering.centroids,
        featureNames: standardized.featureNames,
        featureStatistics: standardized.statistics,
        metrics: {
            inertia: clustering.inertia,
            silhouetteScore: silhouette.score,
            iterations: clustering.iterations,
            converged: clustering.converged
        },
        settings: {
            mode,
            k: selectedK,
            seed,
            maxIterations,
            tolerance
        },
        evaluation,
        dataQuality: rfm.report
    };
}
