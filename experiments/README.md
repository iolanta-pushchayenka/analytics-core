# Sample Superstore forecasting experiment

The experiment forecasts the next seven calendar days of total daily sales and compares ordinary least squares (OLS) linear regression with a last-observation naïve baseline. The [experiment runner](runSuperstore.js) uses the shared preparation and forecasting code. The [saved experiment JSON](results/superstore-forecast.json) contains the data quality report, each evaluation window, pooled metrics, and the final forecasts.

## Dataset and provenance MIN-02

The input is `experiments/data/Sample_Superstore.csv`, a comma-delimited UTF-8 file with 9,994 order-line records. `Order Date` determines the aggregation date and `Sales` supplies the amount. The runner also maps `Order ID`, `Customer ID`, and `Category` for shared preparation. Forecast eligibility requires only the date and amount, and the regression uses only calendar features.

The local file's Windows download metadata identifies a specific revision of a third-party GitHub Gist. The downloaded revision and the experiment input have the same SHA-256, `a798cff935a7ffa8032b793d6116eb87f6cb9e371b0f286267d9f10abb0ba00a`. The original Tableau release, any transformations before republication, and redistribution terms require confirmation. [Verified Gist download](https://gist.githubusercontent.com/SharmaAshwini/8bd642f6c46792a9c40c8ccad60391e9/raw/4fd45d58a0a81c69814d270d7658f5e2a2d81154/Sample_Superstore.csv) · [Tableau's Sample Superstore documentation](https://help.tableau.com/current/pro/desktop/en-us/getstarted_buildmanual_ex1basic.htm)

## Data preparation and feature engineering MIN-03

1. **Validate CSV structure.** The shared Papa Parse wrapper strips a UTF-8 BOM, detects the delimiter and line break, and skips bare blank lines. It rejects blank or duplicate headers, malformed quoting, inconsistent field counts, and files without usable headers or data. Mapped columns must exist and each can be used only once.
2. **Normalize and select.** The runner uses explicit day/month/year parsing (`DMY_SLASH`, with two-digit years in the 2000s) to avoid ambiguous dates. Valid dates become `YYYY-MM-DD`. The `dot` amount format accepts signed decimal strings without thousands separators and canonicalizes them to at most 12 integer digits and six fractional digits. The integrity check gates selection. Rows with missing or invalid dates or amounts are excluded from daily sales. Valid zero and negative amounts are eligible, so the sum can reflect offsetting entries. The pipeline sums every eligible line without deduplicating by order ID. All 9,994 records were eligible, integrity passed, and the report recorded zero missing or invalid dates or amounts, zero negative or zero amounts, and zero missing customer IDs.
3. **Flag high values.** The row-level diagnostic uses the upper Tukey fence `Q3 + 1.5 × IQR` with R-7 quartiles on valid nonnegative amounts. It flagged 1,167 lines. Flags do not change eligibility, amounts, or model fitting, so computing this report on the full CSV does not inform the backtest. Keeping high values preserves sales spikes that may represent legitimate transactions.
4. **Build the daily target.** The code sums sales by order date in integer millionths before converting each total to a number. It fills the UTC calendar from the first through the last observed date. The result has 1,458 calendar days, of which 1,237 have observed revenue and 221 (15.16%) have `null` revenue. An absent date could reflect missing records, so the pipeline avoids zero-filling or interpolation. Missing dates retain their calendar position and are skipped as training targets and scoring actuals. Both methods still forecast those dates.

The regression uses seven predictors in this order: elapsed calendar days from the first series date (2014-01-03), followed by six binary weekday indicators for Tuesday through Sunday. Monday has six zeros. Omitting its indicator avoids exact collinearity with the intercept and lets each weekday coefficient represent a difference from Monday at the same trend level. A common UTC origin preserves elapsed time across gaps, evaluation windows, and future predictions. These calendar inputs are known in advance. The model uses raw day counts and binary indicators without feature scaling or target transformation, keeping the slope in sales units per calendar day.

## Regression and naïve baseline MIN-04

**Linear regression.** The model fits one intercept and seven coefficients by minimizing the sum of squared errors on observed daily totals. The implementation adds a column of ones and solves the design matrix directly with `ml-matrix` singular value decomposition (`OLS-SVD`). It requires at least eight observed targets and a full-rank design. SVD supports the rank check and avoids forming the normal equations. The model has no regularization or tuning step. The final all-history fit has intercept `1495.707840` and coefficients `[0.897189, -515.689400, -1235.614273, -275.234031, 22.699916, -411.242757, -210.867424]`, rounded to six decimal places in the feature order above.

**Naïve baseline.** At each origin, the baseline repeats the most recent observed daily revenue across the horizon, skipping trailing missing days. It has no fitted coefficients or tuning and measures whether the regression improves on simple persistence under the same information cutoff.

## Evaluation protocol and results MIN-02 and MIN-04

The split is chronological and uses calendar days, including missing days. Train gets the floor of 70% of the days, Validation gets the floor of 15%, and Test gets the remainder. The Train dates below are derived from the first Validation date and the stored Train length.

| Split      | Inclusive dates          | Calendar days |
| ---------- | ------------------------ | ------------: |
| Train      | 2014-01-03 to 2016-10-18 |         1,020 |
| Validation | 2016-10-19 to 2017-05-24 |           218 |
| Test       | 2017-05-25 to 2017-12-30 |           220 |

Validation and Test each use 32 consecutive, non-overlapping forecast windows. The nominal horizon is seven days. The last window is shortened to one day in Validation and three days in Test to stay within the split. At each origin, OLS is refitted on all observed history through that date and the baseline is updated from the same history. The first Validation origin sees Train only. The first Test origin also sees all of Validation. Later origins can use earlier observations from their own split once those dates have passed. This simulates repeated forecasts as new actuals become available and keeps each window's actuals out of its own fit.

MAE is the mean absolute error. RMSE is the square root of the mean squared error and gives more weight to large misses. Both use the original `Sales` units and are pooled across scored dates, with equal weight per observed day. Coverage is the share of forecast dates with observed actuals and is shared by both methods. Values below are rounded from the saved JSON.

| Split      | Scored days | Coverage |  OLS MAE | OLS RMSE | Naïve MAE | Naïve RMSE |
| ---------- | ----------: | -------: | -------: | -------: | --------: | ---------: |
| Validation |   187 / 218 |   85.78% | 1,684.73 | 2,315.66 |  1,934.99 |   2,847.83 |
| Test       |   203 / 220 |   92.27% | 1,789.27 | 2,566.52 |  2,420.57 |   3,457.90 |

After the backtest, the runner refits OLS on all 1,237 observed dates and produces both forecasts for 2017-12-31 through 2018-01-06. These dates are beyond the observed series and excluded from the reported metrics.

## Interpretation, limitations, and reproducibility MIN-08

OLS had lower MAE and RMSE than persistence on both splits, although its own errors were higher on Test than on Validation. The results support the trend-and-weekday model for this sample and evaluation procedure. The two periods cover different dates and have different coverage, so their errors summarize different sets of observations.

The sample represents a single historical retail dataset. Forecasts aggregate across its product, customer, and geographic mix, which limits conclusions about individual segments or other retailers. If absent dates are concentrated on quiet days or reflect systematic omissions, training and scoring on observed days can bias the estimates and overstate performance across the full calendar. Large sales can influence the squared-error fit and RMSE. The regression assumes a linear trend with fixed weekday effects and has no explicit annual seasonality, holidays, promotions, or prediction intervals.

### Step-by-Step Execution Guide

The experiment can be reproduced locally using Node.js 22.

**Step 1 — Open the repository**

Clone the `analytics-core` repository or open an existing local copy.

Open a terminal in the repository root directory, where `package.json` is located.

**Step 2 — Install dependencies**

```bash
npm ci
```

This installs the dependency versions recorded in `package-lock.json`.

**Step 3 — Prepare the dataset**

Make sure the following file exists:

`experiments/data/Sample_Superstore.csv`

The dataset source and SHA-256 checksum are documented in the Dataset and Provenance section.

**Step 4 — Run automated tests**

```bash
npm test
```

To execute only the forecasting tests:

```bash
npm test -- tests/forecasts
```

**Step 5 — Run the forecasting experiment**

```bash
node experiments/runSuperstore.js
```

The script executes the data preparation and forecasting pipeline using the Sample Superstore dataset.

**Step 6 — Examine the results**

The generated results are saved to:

`experiments/results/superstore-forecast.json`

The JSON file contains data-quality information, evaluation windows, MAE/RMSE metrics and seven-day forecasts.

The main evaluation results can be compared with the tables in this README.

**Step 7 — Verify reproducibility**

Repeat the experiment with the same dataset and dependency versions.

The resulting model predictions and evaluation metrics should remain consistent.

For a reproducibility check, compare the numerical results rather than the file's modification timestamp.

## Ridge Regression and Grid Search (MAX-02)

An additional forecasting experiment compares OLS Linear Regression, Ridge Regression and the Naïve Baseline.

Ridge hyperparameter optimization uses a fixed grid of seven lambda values and expanding-window chronological validation. The selected configuration is then evaluated on the Test period without further tuning.

**Run the experiment:**

```bash
node experiments/runSuperstoreRidge.js
```

**Results:** `experiments/results/superstore-ridge-comparison.json`

**Detailed report:** `docs/ridge_grid_search_report.md`

On Sample Superstore, the selected Ridge parameter was λ = 100. Ridge achieved lower Validation MAE, while OLS achieved lower Test MAE and RMSE. The deployed OLS forecasting model was retained.

The experiment does not modify the existing forecasting API or the original Sample Superstore results.
