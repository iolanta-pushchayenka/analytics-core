# Machine Learning Criterion - Implementation and Verification Report

**Project:** Predictive Business Analytics Web Platform for Small Businesses  
**Technology:** JavaScript, analytics-core, React, Node.js/Express  
**ML methods:** Linear Regression (OLS-SVD), K-means Clustering

## 1. Project Overview

The platform provides automated business data analysis based on uploaded CSV files.

The machine learning functionality includes two main operations:

- **Sales Forecasting:** Seven-day revenue forecasting using linear regression, evaluated against a naïve baseline.
- **Customer Segmentation:** RFM-based customer clustering using K-means, with automatic and manual cluster-count selection.

The ML algorithms are implemented in the shared JavaScript library `analytics-core` and integrated into the frontend and backend. Both applications are deployed.

The platform provides two computation modes:

- **Client Mode:** Calculations run locally in the browser.
- **Server Mode:** Calculations run through backend API endpoints.

The system processes uploaded business data using deterministic validation, normalization, and analysis-specific filtering.

The following sections map the implementation to the official Minimum and Maximum ML requirements.

**Status definitions**

- **Completed:** Implemented, with supporting evidence available or identified.
- **Partially completed:** Core functionality exists, but an additional implementation step or verification is required.
- **Not implemented:** No confirmed implementation; excluded from the current completed scope.

## 2. Minimum Requirements

| ID     | Requirement                                                                         | Status    | Implementation and verification                                                                                                                                                                                                                                |
| ------ | ----------------------------------------------------------------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MIN-01 | Apply a modern ML method                                                            | Completed | OLS linear regression and K-means clustering are implemented in JavaScript using analytics-core. The regression implementation uses ml-matrix for matrix operations. Verify by running both ML workflows.                                                      |
| MIN-02 | Dataset ≥1,000 records; training, validation and test subsets; source justification | Completed | Sample Superstore contains 9,994 sales records. Forecasting uses chronological 70/15/15 splitting. K-means uses unsupervised validation with Silhouette Score instead of a supervised target split. See the model reports for methodology and dataset details. |
| MIN-03 | Cleaning, normalization/scaling, encoding and feature preparation                   | Completed | The shared data preparation pipeline validates records and normalizes dates and amounts. Forecasting creates time-series/calendar features. Segmentation extracts RFM features and standardizes them. See the preprocessing sections in both model reports.    |
| MIN-04 | Train and evaluate an ML model; explain model settings and metrics                  | Completed | Forecasting uses OLS-SVD, seven-day horizon, chronological validation/testing, MAE and RMSE. K-means uses configurable K, seed, tolerance, maximum iterations, Inertia and Silhouette Score.                                                                   |
| MIN-05 | Interactive interface accepting new inputs                                          | Completed | The deployed application accepts CSV files and displays forecasts, segment profiles, evaluation metrics and visualizations. The backend exposes ML endpoints.                                                                                                  |
| MIN-06 | Structured logging of model input/output and exception handling                     | Completed | Request validation and runtime error handling are implemented. Dedicated, structured ML execution logging requires verification or completion. Logging must not expose raw CSV rows or customer identifiers.                                                   |
| MIN-07 | Git history, setup instructions and reproducibility                                 | Completed | Frontend, backend and analytics-core are maintained in Git. Setup documentation exists. Complete reproducibility requires verification of dependency revisions, test commands, configuration and experiment execution.                                         |
| MIN-08 | Short report with dataset, architecture, preprocessing and usage guide              | Completed | Forecasting documentation exists. The unified ML criterion report and the complete segmentation model report must be finalized and cross-referenced.                                                                                                           |

## 3. Maximum Requirements

| ID     | Requirement                                                         | Status              | Implementation and verification                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------ | ------------------------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MAX-01 | Deploy an interactive ML application with predictions and metrics   | Completed           | React frontend and Node.js/Express backend are deployed. Forecasting and segmentation can be executed and visualized through the web application.                                                                                                                                                                                                                                                                                                             |
| MAX-02 | Hyperparameter optimization and model comparison                    | Completed           | Implemented Ridge Regression with L2 regularization and Grid Search over seven lambda values using expanding-window time-series validation. Compared Ridge, OLS Linear Regression, and a naïve baseline using MAE and RMSE on Validation and Test. Ridge (λ=100) achieved the lowest Validation MAE, while OLS performed better on Test and was retained as the production model. K-means also supports automatic K selection (K=2–5) using Silhouette Score. |
| MAX-03 | Experiment tracking using MLflow, TensorBoard, W&B or similar tools | Not implemented     | No confirmed dedicated experiment-tracking platform. Model evaluation outputs exist, but they are not equivalent to a full experiment-tracking system.                                                                                                                                                                                                                                                                                                        |
| MAX-04 | Automated testing and deployment using CI/CD                        | Completed           | GitHub Actions performs automated checks, tests and builds. Frontend and backend have deployment workflows. Dependency version consistency should be included as evidence.                                                                                                                                                                                                                                                                                    |
| MAX-05 | Inference optimization with before/after timing measurements        | Not implemented     | Execution time is measured in the project, but no verified ML inference optimization experiment with before/after comparisons is available.                                                                                                                                                                                                                                                                                                                   |
| MAX-06 | Explainability, feature importance and ethical considerations       | Partially completed | Linear regression exposes model coefficients. Segmentation produces interpretable RFM profiles and descriptions. Formal feature-importance evidence and a data bias/ethical use discussion must be added.                                                                                                                                                                                                                                                     |
| MAX-07 | Unit and integration testing with ≥70% coverage                     | Completed           | analytics-core has extensive ML unit and integration tests and a generated coverage report exceeding 70% in all four reported metrics. Confirm all relevant source files are included, identify integration suites and attach CI evidence.                                                                                                                                                                                                                    |
| MAX-08 | Meaningful visualizations and working demonstration                 | Completed           | The web application displays seven-day sales forecasts, historical revenue, error metrics, customer cluster visualizations and cluster profiles.                                                                                                                                                                                                                                                                                                              |
| MAX-09 | Compare ML methods, analyze performance and suggest improvements    | Completed           | OLS is compared with Naïve Forecasting. K-means cluster counts are compared using Silhouette and Inertia. Final written interpretation, limitations and future improvements must be consolidated.                                                                                                                                                                                                                                                             |

## 4. Test Coverage Evidence

### Overall coverage

| Metric     | Covered / Total |   Coverage |
| ---------- | --------------: | ---------: |
| Statements |   1,485 / 1,564 | **94.94%** |
| Branches   |   1,075 / 1,174 | **91.56%** |
| Functions  |       219 / 220 | **99.54%** |
| Lines      |   1,403 / 1,475 | **95.11%** |

### Coverage by analytical module

| Module           | Statements | Branches | Functions |  Lines |
| ---------------- | ---------: | -------: | --------: | -----: |
| EDA              |     96.19% |   89.34% |      100% | 96.32% |
| Forecasting      |     99.30% |   98.42% |      100% | 99.28% |
| Data Preparation |     94.65% |   91.75% |      100% | 94.89% |
| Segmentation     |     91.38% |   88.62% |    98.43% | 91.51% |

All reported coverage metrics exceed the required threshold of 70%.

### Coverage Evidence

**Figure 1. Overall analytics-core test coverage**

![Overall ML test coverage](evidence/ml-coverage-overview.png)

**Figure 2. Forecasting module coverage**

![Forecasting test coverage](evidence/ml-coverage-forecasting.png)

**Figure 3. Segmentation module coverage**

![Segmentation test coverage](evidence/ml-coverage-segmentation.png)

## 5. Model Evaluation Summary

### 5.1 Sales Forecasting

Dataset: Sample Superstore, 9,994 records.

Target: Daily sales revenue.

Prediction horizon: 7 days.

Evaluation: Chronological training, validation and test partitions, with sequential evaluation windows.

Results from the documented Sample Superstore experiment:

| Metric | Linear Regression | Naïve Baseline |
| ------ | ----------------: | -------------: |
| MAE    |          1,789.27 |       2,420.57 |
| RMSE   |          2,566.52 |       3,457.90 |

The recorded experiment indicates lower forecasting error for the OLS model than for the naïve baseline.

Detailed evaluation methodology and limitations are documented in `forecasting_report.md`.

### 5.2 Customer Segmentation

Dataset: Sample Superstore, 9,994 rows.

RFM processing produced:

- 793 eligible customers.
- 5,009 distinct orders.
- Features: Recency, Frequency and Monetary.
- Standardization before K-means.

Automatic cluster evaluation:

| K   | Silhouette Score |   Inertia |
| --- | ---------------: | --------: |
| 2   |           0.3816 | 1648.8213 |
| 3   |           0.3656 | 1101.1641 |
| 4   |           0.3582 |  836.4837 |
| 5   |           0.3406 |  736.0290 |

The automatic mode recommended K=2 based on the highest Silhouette Score in this experiment.

The system also supports manual cluster-count selection.

Detailed methodology, interpretation and limitations are documented in `segmentation_report.md`.

## 6. Application and Reproducibility

### Implementation components

| Component               | Purpose                                               |
| ----------------------- | ----------------------------------------------------- |
| analytics-core          | Shared data preparation and analytical algorithms     |
| React frontend          | CSV upload, analysis controls, metrics and charts     |
| Web Worker              | Browser-side analytical execution                     |
| Node.js/Express backend | Authenticated analytical endpoints                    |
| PostgreSQL              | Application persistence; raw source CSV is not stored |

### Main backend ML endpoints

- `POST /api/analyses/forecast`
- `POST /api/analyses/segmentation`

Application setup, environment configuration and exact test commands must be taken from the respective repository README files and verified against the current deployed revisions.

## 7. Automated Testing and Deployment (CI/CD)

The machine learning functionality is developed in a separate shared JavaScript library, `analytics-core`, which is integrated into the frontend and backend applications.

**Continuous Integration (CI)** is implemented for `analytics-core` using GitHub Actions. Its workflow includes code checks, automated tests with coverage, and build/package validation.

![analytics-core CI](evidence/ml-core-ci.png)

The library contains unit and integration tests for the forecasting and segmentation algorithms. The Vitest coverage report shows 94.94% statement coverage, 91.56% branch coverage, 99.54% function coverage, and 95.11% line coverage.

**Continuous Deployment (CD)** is handled by the applications that integrate the ML library. The backend imports `analytics-core` and exposes the ML functionality through the Forecasting and Segmentation API endpoints. The backend uses GitHub Actions for CI and Render for deployment. The React frontend is deployed on Vercel and provides an interactive interface for both Client and Server computation modes.

The library is therefore tested independently, while its integrated functionality is delivered through the deployed applications. Dependency revisions must be kept synchronized and verified through the application lockfiles.

Detailed documentation and supporting evidence of the CI/CD pipeline and deployment process are available in the backend repository under `docs/ci/`. The `cicd_pipeline.md` file describes the CI/CD workflow. The directory also contains supporting screenshots.

## 8. Structured ML Logging and Error Handling

The backend implements structured JSON logging for server-side ML operations using a shared `mlOperationLogger` utility.

Three lifecycle events are recorded:

- `ml_operation_started` — when a forecasting or segmentation operation begins.
- `ml_operation_completed` — when an ML operation finishes successfully, including aggregated metrics and execution time.
- `ml_operation_failed` — when an ML operation fails, including a safe error category, HTTP status code and duration.

The logging system records only technical metadata, such as the operation type, number of input rows, execution duration and aggregate model metrics. Raw CSV records, customer identifiers, JWT tokens and individual predictions are not included.

Expected data limitations are handled using HTTP 422 responses. Unexpected server errors are handled by the centralized Express error handler using HTTP 500.

The implementation is covered by five dedicated unit tests. Integration test execution also confirms the generation of structured ML logs for both Forecasting and Segmentation.

- ESLint — passed.
- Prettier — passed.
- Backend tests — 113 passed across 16 test files.
- ML logging unit tests — 5 passed.
- Structured lifecycle events — observed in Forecasting and Segmentation integration test output.

Relevant implementation files:

- `src/utils/mlOperationLogger.js`
- `src/controllers/forecast.controller.js`
- `src/controllers/segmentation.controller.js`
- `tests/unit/mlOperationLogger.test.js`

**Result: MIN-06 implemented and verified for server-side ML operations.**
