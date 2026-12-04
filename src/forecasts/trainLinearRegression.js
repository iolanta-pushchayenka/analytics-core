import { Matrix, SingularValueDecomposition } from "ml-matrix";
/**
 * Validate the regression feature matrix and target vector.
 * Training requires finite numeric values and matching row counts.
 */
export function validateRegressionData(X, y) {
    if (!Array.isArray(X) || !Array.isArray(y)) {
        throw new Error("X and y must be arrays");
    }

    if (X.length === 0 || y.length === 0) {
        throw new Error("Training data cannot be empty");
    }

    if (X.length !== y.length) {
        throw new Error("X and y must have the same number of rows");
    }

    // Our feature engineering produces seven numeric features.
    const expectedFeatures = 7;

    for (const row of X) {
        if (
            !Array.isArray(row) ||
            row.length !== expectedFeatures ||
            !row.every((value) => Number.isFinite(value))
        ) {
            throw new Error("Invalid regression features");
        }
    }

    if (!y.every((value) => Number.isFinite(value))) {
        throw new Error("Invalid regression targets");
    }
}

/**
 * Train a multiple linear regression model using OLS and SVD.
 * Returns the intercept and coefficients for seven date features.
 */
export function trainLinearRegression(X, y) {
    // Validate the input matrix and target vector.
    validateRegressionData(X, y);

    const featureCount = 7;
    const parameterCount = featureCount + 1;

    // Require at least one observation per model parameter.
    if (X.length < parameterCount) {
        throw new Error("Insufficient observations for linear regression");
    }

    // Add a column of ones for the intercept.
    const designRows = X.map((row) => [1, ...row]);
    const designMatrix = new Matrix(designRows);

    // Convert observed revenue into a column vector.
    const targetVector = Matrix.columnVector(y);

    // Decompose the matrix to check its rank.
    const svd = new SingularValueDecomposition(designMatrix);

    if (svd.rank < parameterCount) {
        throw new Error("Regression features are linearly dependent");
    }

    // Find the least-squares coefficients.
    const beta = svd.solve(targetVector).to1DArray();

    return {
        intercept: beta[0],
        coefficients: beta.slice(1),
        featureCount,
        method: "OLS-SVD"
    };
}
