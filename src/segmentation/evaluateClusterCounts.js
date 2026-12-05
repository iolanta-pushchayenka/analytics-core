import { runKmeans } from "./runKmeans.js";
import { calculateSilhouetteScore } from "./calculateSilhouetteScore.js";

const DEFAULT_K_VALUES = [2, 3, 4, 5];

// Compare different cluster counts using the same standardized RFM data.
export function evaluateClusterCounts(
    standardizedCustomers,
    {
        kValues = DEFAULT_K_VALUES,
        seed = 42,
        maxIterations = 100,
        tolerance = 1e-6
    } = {}
) {
    if (
        !Array.isArray(standardizedCustomers) ||
        standardizedCustomers.length < 2
    ) {
        throw new Error("At least two standardized customers are required");
    }

    if (
        !Array.isArray(kValues) ||
        kValues.length === 0 ||
        kValues.some(
            (k) =>
                !Number.isInteger(k) ||
                k < 2 ||
                k > standardizedCustomers.length
        ) ||
        new Set(kValues).size !== kValues.length
    ) {
        throw new Error("Invalid K values");
    }

    const evaluations = [];

    // Run K-means and calculate quality metrics for each K.
    for (const k of kValues) {
        const clustering = runKmeans(standardizedCustomers, {
            k,
            seed,
            maxIterations,
            tolerance
        });

        const silhouette = calculateSilhouetteScore(
            standardizedCustomers,
            clustering.assignments
        );

        const clusterSizes = Array(k).fill(0);

        for (const assignment of clustering.assignments) {
            clusterSizes[assignment.cluster]++;
        }

        evaluations.push({
            k,
            silhouetteScore: silhouette.score,
            inertia: clustering.inertia,
            iterations: clustering.iterations,
            converged: clustering.converged,
            clusterSizes,
            minClusterSize: Math.min(...clusterSizes),
            minClusterPercentage:
                (Math.min(...clusterSizes) / standardizedCustomers.length) * 100
        });
    }

    // Select the highest Silhouette Score among converged results.
    const convergedEvaluations = evaluations
        .filter((evaluation) => evaluation.converged)
        .sort(
            (first, second) =>
                second.silhouetteScore - first.silhouetteScore ||
                first.k - second.k
        );

    const recommended = convergedEvaluations[0] ?? null;

    return {
        evaluations,
        recommendedK: recommended?.k ?? null,
        recommendation: recommended
    };
}
