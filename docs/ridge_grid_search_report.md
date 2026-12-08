# Ridge Regression Hyperparameter Optimization and Model Comparison

## 1. Objective

The objective of this experiment was to evaluate whether Ridge Regression could improve daily sales forecasting compared with the existing Ordinary Least Squares (OLS) Linear Regression model.

The experiment was designed to satisfy the MAX-02 requirement by implementing hyperparameter optimization, comparing multiple forecasting methods, and providing an evidence-based justification for the model used in the application.

Three forecasting methods were evaluated:

- **OLS Linear Regression:** the existing forecasting model.
- **Ridge Regression:** a linear model with L2 regularization.
- **Naïve Baseline:** a simple method that repeats the last observed daily revenue.

## 2. Dataset and Preprocessing

The experiment used the Sample Superstore dataset containing 9,994 sales records.

Sales were aggregated into a continuous daily revenue time series covering 1,458 calendar days.

Of these days, 1,237 contained observed sales and 221 had missing revenue observations.

Missing observations were retained as null values. They were excluded from model training and error calculation rather than being replaced with zero.

Seven calendar features were used:

1. Number of elapsed days from the beginning of the dataset.
2. Tuesday indicator.
3. Wednesday indicator.
4. Thursday indicator.
5. Friday indicator.
6. Saturday indicator.
7. Sunday indicator.

Monday was used as the reference weekday.

Ridge Regression standardized the features separately within each training window using training-only means and population standard deviations. The intercept was not regularized.

## 3. Evaluation Methodology

The dataset was divided chronologically without shuffling.

| Partition  | Calendar days |        Proportion |
| ---------- | ------------: | ----------------: |
| Train      |         1,020 | Approximately 70% |
| Validation |           218 | Approximately 15% |
| Test       |           220 | Approximately 15% |

An expanding-window evaluation approach was applied.

At each forecast origin, models were trained using historical observations available up to that date. Predictions were generated for the following seven calendar days, or fewer days for a shortened final window.

Validation and Test each contained 32 non-overlapping forecast windows.

The evaluation included 187 observed Validation dates and 203 observed Test dates.

The main evaluation metric was **Mean Absolute Error (MAE)**. Root Mean Squared Error (RMSE) was used as an additional metric, particularly to assess the influence of larger forecasting errors.

## 4. Ridge Regression and Hyperparameter Optimization

Ridge Regression applies L2 regularization to reduce the magnitude of model coefficients.

The implemented training objective was:

MSE + λ × sum of squared standardized feature coefficients.

The intercept was excluded from the regularization penalty.

The model was fitted using Singular Value Decomposition (SVD), implemented with the existing `ml-matrix` dependency.

A custom exhaustive Grid Search was used to evaluate the following regularization strengths:

`[0.0001, 0.001, 0.01, 0.1, 1, 10, 100]`

Each candidate was evaluated using the same expanding-window Validation protocol.

The selection rules were defined as follows:

- Minimize pooled Validation MAE.
- Use pooled Validation RMSE as the first tie-breaker.
- Prefer the smaller regularization parameter when both metrics are tied within the predefined numerical tolerance.

The Grid Search was implemented in JavaScript without using the Python scikit-learn GridSearchCV class.

### Grid Search Results

|  Lambda | Validation MAE | Validation RMSE |
| ------: | -------------: | --------------: |
|  0.0001 |       1,684.72 |        2,315.65 |
|   0.001 |       1,684.63 |        2,315.61 |
|    0.01 |       1,683.68 |        2,315.18 |
|     0.1 |       1,674.75 |        2,312.68 |
|       1 |       1,629.32 |        2,315.45 |
|      10 |       1,597.17 |        2,336.83 |
| **100** |   **1,591.87** |        2,343.54 |

All seven configurations completed successfully.

**Selected regularization parameter: λ = 100.**

The selected value produced the lowest Validation MAE among the tested candidates.

## 5. Model Comparison

### Validation Results

| Model                      |          MAE |         RMSE |
| -------------------------- | -----------: | -----------: |
| OLS Regression             |     1,684.73 | **2,315.66** |
| Ridge Regression (λ = 100) | **1,591.87** |     2,343.54 |
| Naïve Baseline             |     1,934.99 |     2,847.83 |

Ridge Regression achieved approximately 5.51% lower Validation MAE than OLS.

According to the predefined model-selection rule, Ridge Regression was selected as the best Validation model.

### Test Results

The selected Ridge parameter was retained during Test evaluation. No additional tuning was performed using Test results.

| Model                      |          MAE |         RMSE |
| -------------------------- | -----------: | -----------: |
| **OLS Regression**         | **1,789.27** | **2,566.52** |
| Ridge Regression (λ = 100) |     1,837.23 |     2,734.03 |
| Naïve Baseline             |     2,420.57 |     3,457.90 |

OLS achieved approximately 2.68% lower Test MAE than Ridge Regression.

OLS also produced a lower Test RMSE, indicating better performance on the evaluated Test period according to both metrics.

The Naïve Baseline performed substantially worse than both regression models.

## 6. Interpretation and Final Decision

The Grid Search demonstrated that Ridge Regression could improve Validation MAE compared with OLS.

However, this improvement did not persist on the Test period. Although Ridge was the Validation-selected model, OLS achieved lower Test MAE and RMSE.

The experiment therefore did not provide sufficient evidence to replace the existing OLS model in the deployed application.

**The production forecasting model remains OLS Linear Regression.**

This is a product-level decision based on the overall experimental evidence and the existing deployment, not a retrospective change to the Validation-selected model.

## 7. Reproducibility

The experiment is implemented in the `analytics-core` repository.

Main implementation files:

- `experiments/forecasting/trainRidgeRegression.js`
- `experiments/forecasting/evaluateForecastComparison.js`
- `experiments/forecasting/runValidationGridSearch.js`
- `experiments/runSuperstoreRidge.js`

Execution command:

```bash
node experiments/runSuperstoreRidge.js
```

Saved output:

`experiments/results/superstore-ridge-comparison.json`

The experiment also verifies that OLS and Naïve results match the previously saved forecasting experiment.

The CSV source and individual customer records are not included in the comparison output.

## 8. MAX-02 Requirement Verification

| Requirement                  | Implemented solution                                          | Verification                          |
| ---------------------------- | ------------------------------------------------------------- | ------------------------------------- |
| Hyperparameter optimization  | Exhaustive Grid Search for Ridge λ                            | Seven candidate Validation results    |
| Multiple model comparison    | OLS, Ridge and Naïve                                          | Validation and Test tables            |
| Time-series-aware validation | Expanding-window chronological evaluation                     | Shared evaluation windows and tests   |
| Prevention of data leakage   | Training-only scaling and Validation-only selection           | Unit and integration tests            |
| Model selection              | Minimum Validation MAE with predefined tie-breakers           | Selection record in JSON              |
| Model justification          | Comparison of Validation and Test performance                 | Documented decision to retain OLS     |
| Reproducibility              | Fixed parameter grid, deterministic fitting and saved results | Experiment runner and automated tests |

## 9. Conclusion

The MAX-02 experiment successfully implemented Ridge Regression, exhaustive hyperparameter optimization and a chronological comparison with OLS Regression and the Naïve Baseline.

Ridge Regression with λ = 100 achieved the lowest Validation MAE but did not outperform OLS on Test.

The results support retaining OLS as the existing production forecasting model while documenting Ridge Regression as an evaluated experimental alternative.
