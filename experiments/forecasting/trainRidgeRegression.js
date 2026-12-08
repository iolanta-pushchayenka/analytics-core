import { Matrix, SingularValueDecomposition } from "ml-matrix";

const FEATURE_COUNT = 7;

// Validate the training features, targets and regularization strength.
function validateRidgeInput(X, y, lambda) {
    if (!Array.isArray(X) || !Array.isArray(y)) {
        throw new TypeError("X and y must be arrays");
    }

    if (X.length === 0 || X.length !== y.length) {
        throw new RangeError("X and y must have equal, non-zero lengths");
    }

    if (!Number.isFinite(lambda) || lambda <= 0) {
        throw new RangeError("Lambda must be a positive finite number");
    }

    for (let i = 0; i < X.length; i++) {
        if (
            !Array.isArray(X[i]) ||
            X[i].length !== FEATURE_COUNT ||
            !X[i].every(Number.isFinite)
        ) {
            throw new TypeError(
                `Training row ${i} must contain seven finite features`
            );
        }

        if (!Number.isFinite(y[i])) {
            throw new TypeError(`Target ${i} must be finite`);
        }
    }
}

// Calculate training-only feature means and population standard deviations.
function calculateFeatureStatistics(X) {
    const n = X.length;

    const means = Array.from(
        { length: FEATURE_COUNT },
        (_, j) => X.reduce((sum, row) => sum + row[j], 0) / n
    );

    const scales = means.map((mean, j) => {
        const variance =
            X.reduce((sum, row) => sum + (row[j] - mean) ** 2, 0) / n;

        const std = Math.sqrt(variance);

        return std === 0 ? 1 : std;
    });

    if (
        !means.every(Number.isFinite) ||
        !scales.every((value) => Number.isFinite(value) && value > 0)
    ) {
        throw new RangeError("Invalid feature statistics");
    }

    return { means, scales };
}

// Fit Ridge using standardized features and augmented least squares with SVD.
export function trainRidgeRegression(X, y, lambda) {
    validateRidgeInput(X, y, lambda);

    const n = X.length;
    const { means, scales } = calculateFeatureStatistics(X);

    // Penalize seven slopes, but never the intercept in column zero.
    const penalty = Math.sqrt(n * lambda);

    if (!Number.isFinite(penalty)) {
        throw new RangeError("Regularization penalty is not finite");
    }

    const designRows = X.map((row) => [
        1,
        ...row.map((value, j) => (value - means[j]) / scales[j])
    ]);

    // Adding seven penalty rows implements the L2 regularization term.
    for (let j = 0; j < FEATURE_COUNT; j++) {
        const penaltyRow = Array(FEATURE_COUNT + 1).fill(0);
        penaltyRow[j + 1] = penalty;
        designRows.push(penaltyRow);
    }

    const targets = [...y, ...Array(FEATURE_COUNT).fill(0)];

    const design = new Matrix(designRows);
    const targetMatrix = Matrix.columnVector(targets);

    const svd = new SingularValueDecomposition(design);
    const solution = svd.solve(targetMatrix);

    const standardizedIntercept = solution.get(0, 0);

    const standardizedCoefficients = Array.from(
        { length: FEATURE_COUNT },
        (_, j) => solution.get(j + 1, 0)
    );

    // Convert standardized slopes back to the original calendar feature units.
    const coefficients = standardizedCoefficients.map(
        (coefficient, j) => coefficient / scales[j]
    );

    const intercept =
        standardizedIntercept -
        coefficients.reduce(
            (sum, coefficient, j) => sum + coefficient * means[j],
            0
        );

    if (!Number.isFinite(intercept) || !coefficients.every(Number.isFinite)) {
        throw new RangeError("Ridge fitting produced nonfinite coefficients");
    }

    return {
        method: "Ridge-SVD",
        intercept,
        coefficients,
        featureCount: FEATURE_COUNT,
        lambda
    };
}
