## 1. Dataset Description

The customer segmentation model was evaluated using **Sample Superstore**, a retail sales dataset containing customer orders, transaction dates and sales amounts.

The purpose of segmentation is to divide customers into groups based on their purchasing behavior.

Unlike Sales Forecasting, which predicts future revenue, Customer Segmentation identifies similarities between existing customers.

### Dataset Characteristics

| Parameter                    | Value                        |
| ---------------------------- | ---------------------------- |
| Dataset                      | Sample Superstore            |
| Original records             | 9,994                        |
| Eligible transaction records | 9,994                        |
| Unique customers             | 793                          |
| Unique orders                | 5,009                        |
| Reference date               | 2017-12-30                   |
| Segmentation method          | K-means Clustering           |
| Customer features            | Recency, Frequency, Monetary |
| Feature scaling              | Standardization              |

### Required Dataset Columns

Customer segmentation uses four types of information:

- **Order Date** — determines when the customer made a purchase.
- **Sales Amount** — represents the monetary value of the transaction.
- **Customer ID** — identifies transactions belonging to the same customer.
- **Order ID** — identifies unique orders.

Customer ID and Order ID are required for RFM segmentation because transactions must be correctly grouped by customer and order.

### Why This Dataset Was Selected

Sample Superstore was selected because it contains more than 1,000 transaction records and provides the information needed to study purchasing behavior.

The dataset allows the system to:

1. Identify individual customers.
2. Count their orders.
3. Calculate their total spending.
4. Determine how recently they purchased.
5. Compare different customer groups.

The dataset includes 9,994 transaction records, which were aggregated into 793 customer-level RFM records.

The application is not limited to Sample Superstore. Users can upload other suitable CSV datasets containing the required information.

## 2. Model Architecture

Customer Segmentation is implemented using **K-means Clustering**, an unsupervised machine learning algorithm.

The algorithm is implemented in JavaScript in the shared `analytics-core` library and is available in both Client and Server computation modes.

### 2.1 What K-means Does

K-means divides customers into K clusters based on similarities in their numerical features.

Customers with similar RFM characteristics are assigned to the same cluster.

The algorithm works iteratively:

1. Initialize K cluster centroids.
2. Assign each customer to the nearest centroid.
3. Recalculate centroids using the assigned customers.
4. Repeat assignment and centroid updates.
5. Stop when the convergence condition or iteration limit is reached.

The resulting clusters are then interpreted using their original RFM values.

### 2.2 RFM Features

The model uses three features.

**Recency (R)**

The number of days since the customer's latest eligible purchase, measured relative to the dataset's reference date.

A smaller Recency value means the customer purchased more recently.

**Frequency (F)**

The number of distinct orders made by the customer.

Repeated rows belonging to the same order are counted as one order.

**Monetary (M)**

The customer's total spending across eligible purchases.

A higher Monetary value means the customer generated more revenue in the dataset.

### 2.3 Feature Standardization

RFM features have different numerical scales.

For example, Monetary values may be much larger than Frequency values.

Without scaling, Monetary could dominate Euclidean distances mainly because of its numerical magnitude.

The system therefore standardizes the RFM features before K-means clustering.

The original RFM values are preserved for interpreting the results.

### 2.4 Model Settings

| Setting        | Purpose                                    |
| -------------- | ------------------------------------------ |
| K              | Number of customer clusters                |
| Seed           | Makes centroid initialization reproducible |
| Max Iterations | Limits the number of algorithm iterations  |
| Tolerance      | Controls the stopping condition            |
| Automatic Mode | Evaluates candidate values of K            |
| Manual Mode    | Uses a user-selected value of K            |

### 2.5 Automatic and Manual Modes

**Automatic Mode**

The system evaluates candidate cluster counts from K=2 to K=5, subject to the available data.

It calculates the Silhouette Score for each evaluated configuration and recommends the best candidate according to the implemented selection rule.

**Manual Mode**

The user can choose the number of clusters within the supported settings.

This allows users to explore alternative segmentations even when they differ from the automatic recommendation.

### 2.6 Why K-means Was Selected

K-means was selected because it is relatively simple to explain, efficient for numerical customer features and suitable for exploratory customer segmentation.

It also supports an interpretable workflow: customers are grouped using standardized RFM features, then the resulting groups are described using their actual purchasing behavior.

K-means does not determine objectively correct customer categories. The results depend on the input data, selected features, initialization and number of clusters.

## 3. Data Preprocessing and Feature Engineering

Customer segmentation requires numerical customer-level features.

The uploaded CSV file contains transaction-level data, so it must be validated, normalized and transformed before K-means can be applied.

### Step 1 - CSV Upload

The user uploads a CSV file through the application.

The upload wizard displays a preview and allows the user to review the input data.

### Step 2 - Column Mapping

The user identifies the columns containing:

- Order Date.
- Sales Amount.
- Customer ID.
- Order ID.

All four mappings are required to calculate RFM features.

### Step 3 - Data Validation and Normalization

The shared `analytics-core` preparation pipeline validates the dataset.

It normalizes supported date and amount formats and identifies records that cannot be used for a particular calculation.

Relevant functions include:

- `parseCsv()` - reads CSV data.
- `normalizeDate()` - normalizes dates.
- `normalizeAmount()` - normalizes monetary values.
- `validateDataset()` - validates and prepares records.

Data preparation is conservative: invalid values are not silently replaced with invented information.

### Step 4 - Selection of Eligible Purchases

The RFM calculation uses transactions with suitable customer, order, date and amount information.

Only eligible positive-value purchases contribute to the current RFM model.

Records may be excluded because of:

- Invalid dates.
- Invalid monetary values.
- Non-positive sales amounts.
- Missing Customer IDs.
- Missing Order IDs.

The system produces data-quality information describing these exclusions.

A record excluded from RFM may still be useful for other analytical operations.

### Step 5 - RFM Feature Extraction

The `calculateRfm()` function groups eligible transactions by customer.

For each customer, it calculates Recency, Frequency and Monetary.

**Illustrative example**

| Customer | Recency | Frequency | Monetary |
| -------- | ------: | --------: | -------: |
| A        |      10 |         8 |    3,500 |
| B        |     150 |         2 |      400 |
| C        |      30 |         5 |    1,800 |

This example illustrates the features and is not an output from the Sample Superstore experiment.

Repeated transaction rows with the same Order ID are counted only once when calculating Frequency.

Monetary is calculated using the eligible purchase amounts.

The latest eligible purchase date in the dataset is used as the reference date for Recency.

### Step 6 - Standardization

Before clustering, the system standardizes each RFM feature.

Standardization expresses values relative to the mean and standard deviation of that feature.

This makes the three dimensions more comparable when K-means calculates distances.

If a feature has no variation, the implementation handles its zero standard deviation without producing invalid numerical values.

### Step 7 - K-means Input

Each customer is represented by a three-dimensional standardized feature vector:

`[Recency, Frequency, Monetary]`

These vectors are used for clustering.

The algorithm does not use customer names or identifiers as numerical clustering features.

### Why These Steps Matter

RFM extraction converts transaction data into customer behavior indicators.

Validation prevents unsuitable records from affecting the calculation, while standardization reduces the influence of differences in feature scale.

Together, these steps make the clustering process more consistent and easier to interpret.

## 4. Implementation Stages (ML-K1–ML-K4)

Customer segmentation was developed in four main stages.

Each stage focused on a separate part of the complete clustering workflow.

### ML-K1 - RFM Feature Preparation

**Goal:** Transform transaction records into numerical customer features.

The `calculateRfm()` function was implemented to calculate:

- Recency - days since the latest eligible purchase.
- Frequency - number of distinct orders.
- Monetary - total spending on eligible purchases.

The implementation also handles repeated Order IDs, invalid records, missing identifiers and data-quality exclusions.

Unit and integration tests verify the preparation process.

A Sample Superstore experiment produced:

- 9,994 eligible transaction rows.
- 793 customer records.
- 5,009 distinct orders.
- Reference date: 2017-12-30.

**Result:** A reproducible customer-level RFM dataset.

### ML-K2 - Standardization and K-means

**Goal:** Prepare numerical features and implement customer clustering.

The `standardizeRfm()` function standardizes the three RFM features.

The `runKmeans()` function performs K-means clustering using the standardized vectors.

The implementation supports configurable model settings, including K, seed, maximum iterations and tolerance.

Tests cover numerical correctness, deterministic results, invalid settings and insufficient distinct data points.

**Result:** Customers can be assigned to clusters based on their purchasing behavior.

### ML-K3 - Cluster Evaluation and Automatic K Selection

**Goal:** Measure clustering quality and support automatic selection of the number of clusters.

Two evaluation methods were implemented:

- **Silhouette Score** - evaluates how well customers fit their assigned clusters compared with other clusters.
- **Inertia** - measures how close customers are to their cluster centroids.

The `evaluateClusterCounts()` function compares candidate values of K.

Automatic Mode evaluates suitable values from K=2 to K=5 and recommends a configuration using the Silhouette-based selection rule.

The Sample Superstore experiment recommended K=2.

**Result:** The system provides quantitative evidence for selecting the cluster count.

### ML-K4 - Application Integration and Visualization

**Goal:** Make customer segmentation available through the web application.

The segmentation pipeline is integrated into the React frontend and Node.js/Express backend.

The backend provides:

`POST /api/analyses/segmentation`

The application supports both Client and Server computation modes.

The segmentation interface presents cluster visualizations, numerical metrics and customer segment profiles.

The user can choose Automatic or Manual K selection.

**Result:** Customer segmentation can be executed and explored through the deployed web application.

### Final Workflow

**CSV Data → Validation → RFM Features → Standardization → K-means → Evaluation → Segment Interpretation → Visualization**

## 5. Training, Validation and Testing

K-means is an **unsupervised machine learning method**.

Unlike supervised regression or classification, it does not learn from predefined target values or correct class labels.

The purpose is to discover groups of similar customers.

### 5.1 Model Training

The model receives the standardized RFM vectors prepared from eligible customers.

During training, K-means:

1. Initializes K centroids.
2. Assigns each customer to the nearest centroid.
3. Updates the centroids using assigned customers.
4. Repeats until its stopping condition is reached.

The model produces cluster assignments, centroids and training metrics.

### 5.2 Model Settings

The main settings are:

| Parameter      | Purpose                                    |
| -------------- | ------------------------------------------ |
| K              | Determines the number of clusters          |
| Seed           | Supports reproducible initialization       |
| Max Iterations | Sets an upper limit on training iterations |
| Tolerance      | Controls convergence                       |
| Mode           | Selects Automatic or Manual K              |

For the same input and settings, seeded execution is designed to produce reproducible clustering results.

### 5.3 Cluster Evaluation

Because there are no predefined correct cluster labels, the system uses internal clustering metrics.

**Silhouette Score**

Silhouette Score evaluates how well observations fit their assigned clusters compared with other clusters.

Higher scores generally indicate better separation and cohesion.

The score is useful for comparing candidate K values on the same prepared dataset.

**Inertia**

Inertia measures the sum of squared distances between observations and their assigned centroids.

Lower Inertia means observations are closer to their respective centroids.

However, Inertia usually decreases as the number of clusters increases. Therefore, choosing K only by minimizing Inertia would not be sufficient.

### 5.4 Automatic K Evaluation

Automatic Mode compares candidate values of K from 2 to 5, where supported by the dataset.

For each evaluated candidate, the system calculates clustering metrics and records the relevant results.

The recommended cluster count is selected using the Silhouette-based rule.

### 5.5 Manual K Evaluation

Manual Mode allows the user to select a supported K value.

The model still reports its metrics and cluster profiles, allowing the user to inspect the resulting segmentation.

A manual run may produce a valid output even if the configured iteration limit is reached before convergence.

The convergence status is included in the output.

### 5.6 Validation Strategy

The current segmentation workflow evaluates cluster structure using Silhouette Score and Inertia on the available customer-level feature vectors.

It does not use a separate supervised training/validation/test split because the clustering task has no known target labels.

The platform's forecasting functionality separately implements chronological training, validation and testing.

This distinction is important: evaluation methods should match the ML problem being solved.

## 6. Experimental Results and Model Comparison

The customer segmentation algorithm was evaluated using the Sample Superstore dataset.

The goal of the experiment was to compare different cluster counts and select an appropriate segmentation for the dataset.

### 6.1 Experimental Dataset

| Parameter                    |                        Value |
| ---------------------------- | ---------------------------: |
| Original transaction records |                        9,994 |
| Eligible transaction records |                        9,994 |
| Customers analyzed           |                          793 |
| Distinct orders              |                        5,009 |
| Total eligible sales         |               2,297,200.8603 |
| RFM features                 | Recency, Frequency, Monetary |
| Clustering algorithm         |                      K-means |
| Candidate cluster counts     |                 K=2, 3, 4, 5 |

### 6.2 Automatic K Evaluation Results

| K     | Silhouette Score |   Inertia | Iterations | Converged |
| ----- | ---------------: | --------: | ---------: | --------- |
| **2** |       **0.3816** | 1648.8213 |          9 | Yes       |
| 3     |           0.3656 | 1101.1641 |         19 | Yes       |
| 4     |           0.3582 |  836.4837 |         12 | Yes       |
| 5     |           0.3406 |  736.0290 |         15 | Yes       |

All four configurations converged in this experiment.

### 6.3 Cluster Size Comparison

| K   | Cluster sizes         | Smallest cluster |
| --- | --------------------- | ---------------: |
| 2   | 629, 164              |           20.68% |
| 3   | 441, 111, 241         |           14.00% |
| 4   | 341, 101, 55, 296     |            6.94% |
| 5   | 303, 109, 55, 288, 38 |            4.79% |

The cluster sizes sum to 793 customers for every configuration.

### 6.4 Selected Configuration

Automatic Mode recommended **K=2** because it achieved the highest Silhouette Score among the evaluated candidates.

The selected model achieved:

- Silhouette Score: 0.3816.
- Inertia: 1648.8213.
- Iterations: 9.
- Converged: true.
- Cluster sizes: 629 and 164 customers.

The two-cluster solution separates the customers into broader groups.

It does not necessarily mean that only two business-relevant customer categories exist.

### 6.5 Result Interpretation

A Silhouette Score of approximately 0.38 indicates some separation between the clusters, but the groups are not perfectly separated.

This is reasonable for exploratory customer behavior analysis, where customers may share overlapping purchasing patterns.

The experiment also shows that Inertia decreases as K increases.

However, the Silhouette Score becomes lower for K=3, K=4 and K=5.

Therefore, the automatic selection rule recommends K=2 for this dataset.

### 6.6 Manual Comparison

The application also supports manual selection of K.

For example, choosing K=3 creates a more detailed segmentation with cluster sizes of 441, 111 and 241 customers in the documented experiment.

This can be useful when the user wants to inspect more groups, even if the automatic evaluation recommends a different value.

### Conclusion

The Sample Superstore experiment demonstrates that the K-means implementation produces reproducible cluster assignments and meaningful numerical evaluation results.

Automatic selection recommends K=2, while Manual Mode allows alternative cluster counts to be explored.

The final choice should consider both the evaluation metrics and the practical usefulness of the resulting customer segments.

## 7. Application Integration and Usage

Customer segmentation is integrated into the Predictive Business Analytics Web Platform.

Users can analyze their own customer data through the application without writing code or manually implementing clustering algorithms.

### 7.1 Frontend Workflow

The React application provides a guided CSV upload and analysis workflow.

The user:

1. Uploads a CSV file.
2. Reviews the data preview.
3. Confirms the date, amount, Customer ID and Order ID columns.
4. Selects the appropriate data formats.
5. Reviews validation results.
6. Opens the analytical dashboard.
7. Runs customer segmentation.

### 7.2 Client Mode

In Client Mode, segmentation runs locally in the browser.

The application uses a Web Worker and the shared `analytics-core` library.

The original CSV rows and customer-level analytical results are not sent to the backend for History storage in this mode.

### 7.3 Server Mode

In Server Mode, the application sends the analysis request to the authenticated Node.js/Express backend.

The server validates the request and executes the segmentation pipeline using `analytics-core`.

The endpoint is:

`POST /api/analyses/segmentation`

The response contains the clustering results and associated evaluation information.

### 7.4 Segmentation Results

The segmentation output contains:

- Customer-level RFM features and cluster assignments.
- Cluster sizes.
- Cluster centroids.
- Feature statistics.
- Inertia and Silhouette Score.
- Training iterations and convergence status.
- Selected K and model settings.
- Customer segment profiles and interpretation.
- Automatic K evaluation results, when applicable.
- Data-quality information.

The frontend uses these results to populate the segmentation dashboard.

### 7.5 Visualizations

The application provides a customer clustering visualization and segment profiles.

These help the user inspect the resulting groups and compare their purchasing behavior.

The segment profiles provide descriptive information such as:

- Number of customers.
- Percentage of customers.
- Average Recency.
- Average Frequency.
- Average Monetary.
- Total Monetary.
- Segment interpretation.

The visualizations are based on calculated results rather than fixed example values.

### 7.6 Error Handling

The system validates inputs and handles calculation problems.

Examples include:

- Missing Customer ID or Order ID mapping.
- Invalid or incomplete transaction records.
- Too few eligible customers.
- Insufficient distinct feature vectors.
- Invalid model settings.
- Expected clustering failures.

When segmentation cannot be performed, the system reports the problem instead of generating artificial cluster assignments.

### 7.7 Running the Application

The frontend and backend installation instructions are provided in their respective README files.

After starting the application, the user can upload a suitable CSV dataset and generate customer segments.

The deployed application supports an interactive demonstration of the segmentation workflow.

## 8. Automated Tests and Reproducibility

Customer segmentation is covered by automated unit and integration tests using Vitest.

The tests are maintained in the `analytics-core` repository.

### 8.1 Unit Tests

Unit tests verify individual parts of the segmentation algorithm.

| Test file                          | Main purpose                              |
| ---------------------------------- | ----------------------------------------- |
| `calculateRfm.test.js`             | Verify RFM feature extraction             |
| `standardizeRfm.test.js`           | Verify feature standardization            |
| `runKmeans.test.js`                | Verify clustering calculations            |
| `calculateSilhouetteScore.test.js` | Verify Silhouette Score                   |
| `evaluateClusterCounts.test.js`    | Verify candidate K evaluation             |
| `buildSegmentProfiles.test.js`     | Verify cluster profile calculations       |
| `interpretSegments.test.js`        | Verify segment interpretation             |
| `runSegmentation.test.js`          | Verify the complete segmentation pipeline |

The tests cover important behavior such as:

- Correct RFM values.
- Repeated order handling.
- Invalid and missing data.
- Reproducibility with a fixed seed.
- Cluster assignment correctness.
- Invalid K values.
- Convergence behavior.
- Constant features.
- Automatic and Manual K.
- Non-mutation of input data.

### 8.2 Integration Testing

The project includes:

`calculateRfm.integration.test.js`

This test suite verifies that RFM calculation works correctly when integrated with the shared data preparation pipeline.

It checks that eligible purchases are processed correctly and records excluded during preparation are handled appropriately.

The `runSegmentation.test.js` suite also checks the complete segmentation pipeline.

### 8.3 Test Coverage

The segmentation module achieved:

| Coverage metric | Result |
| --------------- | -----: |
| Statements      | 91.38% |
| Branches        | 88.62% |
| Functions       | 98.43% |
| Lines           | 91.51% |

All four reported metrics exceed the required threshold of 70%.

The complete `analytics-core` library achieved 94.94% statement coverage and 91.56% branch coverage.

The overall coverage evidence is provided in `ml_criterion_report.md`.

### 8.4 Continuous Integration

The `analytics-core` repository uses GitHub Actions.

Its CI workflow includes:

- Code checks.
- Automated tests and coverage.
- Build and package validation.

The backend and frontend have their own integration and deployment processes.

## 9. ML Requirements Verification

This section summarizes how Customer Segmentation supports the official Machine Learning diploma requirements.

The complete Minimum and Maximum requirements audit is available in `ml_criterion_report.md`.

| Requirement ID | Requirement                                      | Segmentation implementation                                                                                         | Verification                                               |
| -------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| MIN-01         | Apply an ML method                               | RFM-based K-means implemented in JavaScript                                                                         | Execute the segmentation pipeline                          |
| MIN-02         | Dataset description and evaluation strategy      | Sample Superstore, 9,994 transactions and 793 customer-level feature vectors                                        | Review dataset and RFM output                              |
| MIN-03         | Data preparation and feature processing          | Validation, normalization, RFM feature extraction and standardization                                               | Review preparation functions and RFM results               |
| MIN-04         | Training, settings and evaluation                | Configurable K-means with Silhouette, Inertia, convergence metrics and Automatic K                                  | Review clustering output and experimental results          |
| MIN-05         | Interactive ML interface                         | React segmentation dashboard and authenticated backend endpoint                                                     | Upload a CSV and run segmentation                          |
| MIN-06         | Logging and exception handling                   | Input validation and error handling are implemented; structured ML execution logging requires separate verification | Review backend validation, errors and logs                 |
| MIN-07         | Version control and reproducibility              | Git, seeded execution, tests and documented settings                                                                | Review repository and reproduce the clustering experiment  |
| MIN-08         | ML documentation                                 | This report describes the dataset, algorithm, preprocessing, evaluation and usage                                   | Review Sections 1–9                                        |
| MAX-01         | Deployed interactive ML application              | Segmentation available through the deployed web application                                                         | Run a segmentation analysis                                |
| MAX-02         | Hyperparameter optimization and model comparison | Automatic comparison of K=2–5 using Silhouette Score; broader optimization is not implemented                       | Review K evaluation results                                |
| MAX-04         | CI/CD                                            | Analytics Core CI and application CI/CD integration                                                                 | Review GitHub Actions and backend deployment documentation |
| MAX-06         | Explainability and responsible ML                | Interpretable RFM features, cluster profiles and limitations                                                        | Review segment descriptions and Section 9                  |
| MAX-07         | Tests and coverage ≥70%                          | Unit and integration tests; 91.38% statement coverage                                                               | Review Vitest report and test files                        |
| MAX-08         | Meaningful visualizations and demo               | Cluster scatter plot and RFM profiles                                                                               | Open the segmentation dashboard                            |
| MAX-09         | Compare approaches and future improvements       | Comparison of K=2–5, quantitative evaluation and future directions                                                  | Review Sections 6 and 9                                    |

### Final Summary

The customer segmentation functionality provides a complete process from transaction-level CSV data to customer-level RFM features, K-means clustering and visual interpretation.

The model supports both automatic and manual cluster-count selection.

The Sample Superstore experiment demonstrates numerical evaluation of alternative clustering configurations.

Automated tests and a reproducible implementation provide additional evidence of correctness.

The solution supports the main segmentation-related Minimum requirements and several advanced ML criteria.

Broader algorithm comparison, dedicated experiment tracking and additional clustering validation methods remain outside the current implementation.

The segmentation experiment can be reproduced using the instructions
in [Sample Superstore Segmentation Experiment](../experiments/SEGMENTATION.md).

The aggregated evaluation results are available in
[superstore-segmentation.json](../experiments/results/superstore-segmentation.json).
