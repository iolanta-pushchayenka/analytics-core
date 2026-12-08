# Sample Superstore Customer Segmentation Experiment

This experiment evaluates customer segmentation using **RFM analysis and K-means clustering**. It compares different numbers of clusters, verifies clustering correctness and demonstrates automatic and manual cluster selection.

The experiment uses the shared `analytics-core` implementation.

## 1. Dataset

The experiment uses `experiments/data/Sample_Superstore.csv`, containing 9,994 retail transaction records.

The following columns are mapped:

| Column      | Purpose                     |
| ----------- | --------------------------- |
| Order Date  | Calculate purchase recency  |
| Sales       | Calculate monetary spending |
| Customer ID | Group purchases by customer |
| Order ID    | Count distinct orders       |

The experiment uses the `DMY_SLASH` date format, the `dot` amount format and `twoDigitYearCentury = 2000`.

### Data Preparation Results

| Parameter        |         Result |
| ---------------- | -------------: |
| Original records |          9,994 |
| Eligible records |          9,994 |
| Excluded records |              0 |
| Customers        |            793 |
| Distinct orders  |          5,009 |
| Total monetary   | 2,297,200.8603 |
| Reference date   |     2017-12-30 |

No records were excluded because of invalid dates, invalid amounts, non-positive amounts or missing customer/order identifiers.

## 2. RFM Feature Extraction

Each customer is represented by three features:

- **Recency:** Number of days since the customer's latest eligible purchase.
- **Frequency:** Number of distinct orders made by the customer.
- **Monetary:** Total spending across eligible purchases.

The experiment uses `calculateRfm()` to aggregate eligible transactions into customer-level features.

Repeated Order IDs are counted once when calculating Frequency.

The resulting dataset contains 793 RFM feature vectors.

## 3. Feature Standardization

The three RFM features have different numerical scales.

The experiment uses `standardizeRfm()` to standardize the features before clustering.

This prevents features with larger numeric values from dominating distance calculations only because of their scale.

The original RFM values are preserved for interpreting segment profiles.

## 4. K-means Configuration

The comparative experiment uses the following settings:

| Parameter          | Value                     |
| ------------------ | ------------------------- |
| Algorithm          | K-means                   |
| Candidate K values | 2, 3, 4, 5                |
| Seed               | 42                        |
| Maximum iterations | 100                       |
| Tolerance          | 0.000001                  |
| Evaluation metrics | Silhouette Score, Inertia |

The fixed seed supports reproducible clustering results.

The maximum iteration count limits the number of centroid updates, while tolerance controls the stopping condition.

## 5. Cluster Evaluation

The experiment compares four cluster counts.

| K     | Silhouette Score |   Inertia | Iterations | Converged |
| ----- | ---------------: | --------: | ---------: | --------- |
| **2** |       **0.3816** | 1648.8213 |          9 | Yes       |
| 3     |           0.3656 | 1101.1641 |         19 | Yes       |
| 4     |           0.3582 |  836.4837 |         12 | Yes       |
| 5     |           0.3406 |  736.0290 |         15 | Yes       |

**Silhouette Score** measures how well customers fit their own cluster compared with other clusters. Higher values generally indicate better separation.

**Inertia** measures the total squared distance between customers and their assigned centroids. Lower values indicate more compact clusters, but Inertia commonly decreases as K increases.

Automatic selection recommended **K=2** because it achieved the highest Silhouette Score among the evaluated candidates.

## 6. Cluster Profiles

### Automatic Mode — K=2

| Cluster                     | Customers | Percentage | Avg Recency | Avg Frequency | Avg Monetary |
| --------------------------- | --------: | ---------: | ----------: | ------------: | -----------: |
| High-value active customers |       629 |     79.32% |       74.67 |          6.99 |      3276.76 |
| Less active customers       |       164 |     20.68% |      423.47 |          3.75 |      1439.76 |

The first cluster contains customers with more recent purchases, higher order frequency and higher historical spending.

The second cluster contains less active customers with older purchases and lower spending.

### Manual Mode — K=3

| Cluster                         | Customers | Percentage | Avg Recency | Avg Frequency | Avg Monetary |
| ------------------------------- | --------: | ---------: | ----------: | ------------: | -----------: |
| Recent lower-spending customers |       441 |     55.61% |       87.82 |          5.51 |      1843.93 |
| Less active customers           |       111 |     14.00% |      530.42 |          3.77 |      1636.86 |
| High-value active customers     |       241 |     30.39% |       78.04 |          8.96 |      5403.89 |

Manual K=3 produces a more detailed segmentation, although its Silhouette Score is lower than the automatic K=2 result.

## 7. Automated Verification

The experiment runner verifies:

- Expected dataset and RFM counts.
- Total monetary value.
- Valid cluster assignments.
- Reproducibility with identical settings.
- Correct cluster counts and sizes.
- Valid Silhouette Score and Inertia.
- Automatic recommendation of K=2.
- Manual selection of K=3.
- Consistency of segment profile totals.
- Valid generated segment interpretations.

For the converged K=3 experiment, the number of incorrect assignments to the nearest centroid was **0**.

All verification checks passed in the documented execution.

## 8. Reproduce the Experiment

Use Node.js 22 and run the commands from the `analytics-core` repository root.

### Step 1 — Install dependencies

```bash
npm ci
```

### Step 2 — Prepare the dataset

Make sure the following file exists:

`experiments/data/Sample_Superstore.csv`

### Step 3 — Run the experiment

```bash
node scripts/checkRfmSuperstore.js experiments/data/Sample_Superstore.csv
```

The script performs RFM verification, K-means clustering, candidate K evaluation and segment profile checks.

### Step 4 — Examine the results

After successful execution, the console displays:

- RFM preparation results.
- K-means clustering metrics.
- Candidate K comparison.
- Automatic and Manual segmentation profiles.
- Business interpretations.

The aggregated experiment results are saved to:

`experiments/results/superstore-segmentation.json`

The JSON contains experiment settings, aggregate evaluation metrics and segment profiles. It does not contain original Customer IDs or individual customer feature records.

### Step 5 — Run automated tests

To run the segmentation tests:

```bash
npm test -- tests/segmentation
```

To run the complete library test suite:

```bash
npm test
```

## 9. Limitations

The experiment uses one historical retail dataset.

Cluster assignments depend on RFM features, the number of clusters and the K-means configuration.

The recommended K=2 result represents the best Silhouette Score among the evaluated candidates, not an objectively correct number of customer groups.

The results should be interpreted as exploratory business insights.

## 10. Supporting Evidence

- [Segmentation source code](../src/segmentation/)
- [Segmentation automated tests](../tests/segmentation/)
- [Experiment script](../scripts/checkRfmSuperstore.js)
- [Saved experiment results](results/superstore-segmentation.json)
- [Detailed segmentation report](../docs/SEGMENTATION_REPORT.md)

This experiment provides reproducible evidence of RFM preparation, K-means clustering, automatic K selection and customer segment interpretation.
