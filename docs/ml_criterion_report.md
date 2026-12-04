# ML Criterion: Sales Forecasting

## 1\. Dataset

The model was evaluated using **Sample Superstore**, a sales dataset. Forecasting uses the order date and sales amount.

| Parameter                          | Value                                                       |
| ---------------------------------- | ----------------------------------------------------------- |
| Original records                   | 9,994                                                       |
| Period                             | 1,458 calendar days                                         |
| Days with transactions             | 1,237                                                       |
| Days without recorded transactions | 221                                                         |
| Target variable                    | Daily sales revenue                                         |
| Forecast horizon                   | 7 days                                                      |
| Evaluation split                   | 70% training / 15% validation / 15% testing (chronological) |

## 2\. Model Architecture

Forecasting is implemented in **JavaScript** in the shared `analytics-core` library. The same logic runs in the browser (React) and on the server (Node.js/Express), allowing the two computation modes to be compared using the same algorithm.

The model is **linear regression** over a daily sales time series. The `ml-matrix` library provides matrix operations for the ordinary least squares solution (OLS/SVD). The model forecasts the next **7 days**.

The comparison model is a **naïve baseline** that predicts the last observed value. Both models are evaluated on the same chronological test periods using MAE and RMSE.

**Sample Superstore experiment results (32 sequential evaluation windows):**

| Metric | Linear regression | Naïve baseline |
| ------ | ----------------- | -------------- |
| MAE    | 1,789.27          | 2,420.57       |
| RMSE   | 2,566.52          | 3,457.90       |

## 3\. Data Preprocessing

Preprocessing is performed by the CSV upload wizard and `analytics-core`:

1.  Read the CSV file and preview rows.
2.  Map columns: date and sales amount are required.
3.  Select date and amount formats.
4.  Normalize values and validate records.
5.  Exclude invalid records from the calculation and display warnings.
6.  Aggregate sales by day to create a time series.
7.  Split data chronologically into training, validation and test sets for evaluation.

CSV processing uses `parseCsv`, `validateDataset`, `normalizeDate`, and `normalizeAmount`. Raw CSV files are not stored in the database.

## 4\. Usage Guide

1.  Install and start the frontend and backend using their repository README instructions.
2.  Upload a CSV file containing dates and sales amounts.
3.  Check column mapping, select formats and validate the data.
4.  Choose **Client** (browser) or **Server** (API) computation mode.
5.  Run forecasting and view the chart, 7-day forecast values and metrics.

Server endpoint: `POST /api/analyses/forecast`.

## 5\. ML Criterion Verification Table

| Criterion requirement           | Where implemented                              | How to verify                                                |
| ------------------------------- | ---------------------------------------------- | ------------------------------------------------------------ |
| Dataset description             | Sample Superstore; Section 1                   | Check dataset structure and date/sales columns               |
| Data preprocessing              | CSV Wizard, analytics-core; Section 3          | Upload a CSV and check normalization and validation messages |
| ML model                        | Linear regression in analytics-core; Section 2 | Generate a 7-day forecast                                    |
| Model comparison and evaluation | OLS vs naïve; Section 2                        | Check MAE, RMSE and experimental results                     |
| Application integration         | React and POST /api/analyses/forecast          | Run calculations in client and server modes                  |
| Result visualization            | Forecasting screen                             | View the chart, forecast values and metrics                  |
| Project setup                   | Frontend and backend README files              | Install dependencies and run the                             |
