## 1. Dataset Description

The forecasting model was evaluated using **Sample Superstore**, a retail sales dataset containing information about customer orders and sales.

The dataset was selected because it represents a realistic business scenario. It contains transactions recorded on different dates, allowing the system to calculate daily revenue and forecast future sales.

The forecasting model uses two main columns:

- **Order Date** - the date when a sale was recorded.
- **Sales** - the monetary value of the sale.

Other columns, such as Customer ID and Order ID, are available for additional analysis but are not required for sales forecasting.

### Dataset Characteristics

| Parameter                          | Value                                       |
| ---------------------------------- | ------------------------------------------- |
| Dataset                            | Sample Superstore                           |
| Original records                   | 9,994                                       |
| Time period                        | 1,458 calendar days                         |
| Days with transactions             | 1,237                                       |
| Days without recorded transactions | 221                                         |
| Target variable                    | Daily sales revenue                         |
| Prediction horizon                 | 7 days                                      |
| Data split                         | 70% Training / 15% Validation / 15% Testing |

## 2. Model Architecture

The forecasting functionality is implemented in JavaScript in the shared **`analytics-core`** library.

The same library is used by the React frontend and the Node.js backend. This allows forecasting to run in two modes without implementing different ML algorithms.

### 2.1 Linear Regression

The main model is **Multiple Linear Regression**, trained using Ordinary Least Squares (OLS).

Linear regression estimates the relationship between input features and daily sales revenue.

For example, the model can use calendar-based information to learn how sales change across different days.

The model produces a predicted revenue value for each of the next seven days.

The implementation uses the `ml-matrix` library for matrix calculations. Singular Value Decomposition (SVD) is used to calculate the regression coefficients.

SVD helps solve the linear regression problem using matrix operations.

### 2.2 Naïve Baseline

A second, simple forecasting method is implemented for comparison.

The **Naïve Baseline** uses the last observed revenue value as its prediction.

For example, if the last observed daily revenue was 1,500, the baseline predicts 1,500 for each of the next seven days.

Unlike linear regression, the naïve method does not learn regression coefficients.

It provides a reference result to help determine whether the more complex model improves forecasting accuracy.

### 2.3 Model Settings

| Setting                  | Value               | Purpose                              |
| ------------------------ | ------------------- | ------------------------------------ |
| Main model               | Linear Regression   | Predict future daily revenue         |
| Training method          | OLS using SVD       | Estimate regression coefficients     |
| Matrix library           | ml-matrix           | Perform matrix calculations          |
| Number of input features | 7                   | Represent calendar-based information |
| Forecast horizon         | 7 days              | Produce a one-week forecast          |
| Baseline                 | Last observed value | Provide a simple comparison          |
| Evaluation metrics       | MAE and RMSE        | Measure forecasting errors           |

### 2.4 Why Linear Regression Was Selected

Linear regression was selected as a simple and understandable starting point for sales forecasting.

Its main advantages for this project are:

- It can be implemented and executed in JavaScript.
- It has relatively low computational complexity.
- Its coefficients can be inspected.
- Its predictions can be compared with a simple baseline.
- It is suitable for studying the difference between browser-side and server-side calculations.

Linear regression is not always the most accurate approach for sales forecasting. However, it provides a clear and reproducible baseline for evaluating the system's data preparation and forecasting pipeline.

## 3. Data Preprocessing and Feature Engineering

Data preparation is an important part of the forecasting process.

Raw business data may contain incorrect dates, missing values, different number formats or incomplete records. If these problems are not handled, they may affect the model's results.

The application uses a shared data preparation pipeline implemented in `analytics-core`.

### Step 1 - CSV Upload

The user uploads a CSV file through the React application.

The application reads the file and displays a preview so the user can check the data before starting the analysis.

### Step 2 - Column Mapping

The user confirms which columns represent:

- Transaction date.
- Sales amount.

These two fields are required for forecasting.

Other available columns are optional and can support additional analytical operations.

### Step 3 - Data Format Selection

The user selects or confirms the formats used for dates and monetary amounts.

For example, different CSV files may represent dates and decimal values differently.

The system uses the selected settings to interpret the input consistently.

### Step 4 - Validation and Normalization

The shared preparation pipeline validates records and converts supported values into consistent internal formats.

Relevant functions include:

- `parseCsv()` - parses CSV content.
- `normalizeDate()` - converts supported date formats into a standard representation.
- `normalizeAmount()` - converts supported monetary values into numeric data.
- `validateDataset()` - validates records and prepares data for analysis.

Invalid or incomplete records are reported to the user.

The system applies analysis-specific filtering: a record that cannot be used for forecasting does not automatically have to be removed from every other analytical operation.

The original CSV file is not stored in PostgreSQL.

### Step 5 - Daily Revenue Aggregation

Transactions are grouped by their dates.

For each date, the system calculates the total revenue from eligible transactions.

For example:

| Date       | Transaction sales |       Daily revenue |
| ---------- | ----------------- | ------------------: |
| 2026-01-01 | 100, 200, 150     |                 450 |
| 2026-01-02 | 80, 120           |                 200 |
| 2026-01-03 | No recorded sales | Missing observation |

Daily aggregation converts individual transactions into a time series suitable for forecasting.

The example above is illustrative, not part of the Sample Superstore experiment.

**Missing calendar days are handled explicitly.** A day without recorded transactions is not automatically treated as an observed zero-revenue day.

This distinction is important because missing observations and real zero sales do not necessarily mean the same thing.

### Step 6 - Feature Engineering

The forecasting algorithm creates numerical features from calendar dates.

The current regression model uses seven input features.

These features allow the model to estimate daily revenue based on the time-related information available for each prediction date.

The same feature-generation logic is used during model training and forecasting.

### Step 7 - Chronological Data Split

After preparing the daily time series, the system divides the calendar period into:

- Training: 70%.
- Validation: 15%.
- Testing: 15%.

The records are kept in chronological order.

This is important because randomly mixing past and future observations could give the model access to information that would not be available in a real forecasting scenario.

## 4. Implementation Stages (ML-1–ML-4)

The forecasting functionality was developed in four main stages.

Each stage focused on one part of the complete ML workflow.

### ML-1 - Dataset Preparation

**Goal:** Prepare a suitable dataset and define the forecasting task.

The Sample Superstore dataset was selected for testing.

The forecasting target was defined as daily sales revenue, with a prediction horizon of seven days.

The dataset was examined to identify:

- Total transaction records.
- Available transaction dates.
- Days with recorded transactions.
- Days without recorded transactions.
- Data requirements for forecasting.

**Result:** A defined forecasting task and a dataset suitable for evaluation.

### ML-2 - Baseline and Regression Model

**Goal:** Implement the forecasting methods and define how their accuracy will be measured.

Two approaches were implemented:

1. Linear Regression using OLS/SVD.
2. Naïve Baseline using the last observed value.

The evaluation uses two metrics:

- MAE - Mean Absolute Error.
- RMSE - Root Mean Squared Error.

The baseline was included to determine whether linear regression provides an improvement over a simple prediction strategy.

**Result:** Two forecasting methods that can be evaluated on the same historical periods.

### ML-3 - Server-Side Forecasting Pipeline

**Goal:** Make the forecasting algorithm available through the backend.

The Node.js/Express backend integrates `analytics-core`.

The server-side processing flow includes:

1. Receiving an authenticated request.
2. Validating request structure and input settings.
3. Preparing the dataset.
4. Calculating the forecast.
5. Returning predictions, model evaluation and data-quality information.
6. Handling invalid inputs and expected calculation errors.

The forecasting API endpoint is:

`POST /api/analyses/forecast`

The backend also includes unit and integration tests for its analytical functionality.

**Result:** A forecasting API that can process new data and return calculated results.

### ML-4 - Frontend Integration and Visualization

**Goal:** Allow users to interact with the forecasting model through the web application.

The React frontend provides the CSV upload process, computation mode selection and analytical dashboard.

Two execution modes are supported:

- **Client Mode:** The shared algorithm runs locally in the browser using a Web Worker.
- **Server Mode:** The backend executes the algorithm and returns the results through the API.

The interface displays:

- Historical daily revenue.
- A seven-day revenue forecast.
- Model evaluation metrics.
- A comparison with the naïve baseline.
- Relevant data-quality information.

The forecasting interface is integrated into the deployed web application.

**Result:** An interactive forecasting workflow that can be demonstrated using new CSV input.

### Final Result

The four stages form one complete process:

**CSV Data → Data Preparation → Model Training and Evaluation → Seven-Day Forecast → Visualization**

The shared algorithm helps keep the forecasting logic consistent between Client and Server computation modes.

## 5. Training, Validation and Testing

The forecasting model is evaluated using chronological data splitting.

A time series must be evaluated differently from a dataset where records can be randomly shuffled. In forecasting, future observations must not be used to train a model that predicts earlier dates.

### 5.1 Data Split

The complete calendar period is divided into three parts:

| Subset     | Proportion | Purpose                                          |
| ---------- | ---------: | ------------------------------------------------ |
| Training   |        70% | Fit the regression model                         |
| Validation |        15% | Evaluate model performance on later observations |
| Testing    |        15% | Measure performance on a separate final period   |

The split uses calendar order rather than random selection.

Training comes first, followed by Validation and then Testing.

### 5.2 Model Training

During training, the regression model receives:

- Input features describing the relevant dates.
- Observed daily revenue values.

The model estimates regression coefficients using OLS/SVD.

These coefficients determine how the input features contribute to the predicted revenue.

The naïve baseline does not estimate regression coefficients. It predicts using the last available observed revenue value.

### 5.3 Sequential Evaluation Windows

Validation and Testing are evaluated using sequential forecast windows.

Each window represents a forecasting task starting from a historical point.

The evaluation process is:

1. Select the historical information available at the prediction point.
2. Generate predictions for the following days.
3. Compare predictions with observed revenue values where available.
4. Calculate prediction errors.
5. Continue to the next evaluation window.
6. Combine the results into period-level evaluation metrics.

A normal evaluation window covers up to seven days. The final window of a period may contain fewer days.

When a date has no observed revenue, it is not included as an ordinary zero-error or zero-revenue observation.

### 5.4 Evaluation Metrics

Two metrics are used.

**MAE - Mean Absolute Error**

MAE measures the average absolute difference between predicted and observed revenue.

For example, if the model predicts 1,200 and actual revenue is 1,000, the absolute error is 200.

Lower MAE indicates more accurate predictions on average.

MAE is easy to interpret because it uses the same units as revenue.

**RMSE - Root Mean Squared Error**

RMSE also measures prediction errors, but gives larger errors more weight.

For example, a few very inaccurate predictions can increase RMSE significantly.

This makes RMSE useful for identifying models that sometimes produce large forecasting errors.

Lower RMSE indicates better performance.

### 5.5 Why Both Metrics Are Used

MAE shows the typical size of prediction errors.

RMSE helps reveal the influence of large errors.

Using both provides a more informative evaluation than relying on only one metric.

### 5.6 Validation and Final Testing

The Validation and Testing periods are evaluated separately.

Validation provides information about how the model performs on observations outside its initial training period.

Testing provides an additional evaluation on a later period that is kept separate from the initial training partition.

The implementation returns evaluation results for both periods, including forecast coverage, MAE, RMSE and individual evaluation windows.

The final seven-day forecast is generated after the historical evaluation process.

## 6. Experimental Results and Model Comparison

The forecasting methods were evaluated using the Sample Superstore dataset.

The purpose of the experiment was to compare linear regression with a simple naïve forecasting method.

Both approaches were evaluated using the same historical data and evaluation rules.

### 6.1 Experimental Configuration

| Parameter         | Value                 |
| ----------------- | --------------------- |
| Dataset           | Sample Superstore     |
| Records           | 9,994                 |
| Calendar period   | 1,458 days            |
| Forecast horizon  | 7 days                |
| Data split        | 70% / 15% / 15%       |
| Main model        | OLS Linear Regression |
| Comparison method | Naïve Baseline        |
| Metrics           | MAE, RMSE             |

### 6.2 Forecasting Results

The documented experiment included 32 sequential evaluation windows.

| Metric | Linear Regression | Naïve Baseline |
| ------ | ----------------: | -------------: |
| MAE    |      **1,789.27** |       2,420.57 |
| RMSE   |      **2,566.52** |       3,457.90 |

Both metrics were lower for linear regression.

### 6.3 Result Interpretation

**MAE:** The linear regression model achieved an average absolute error of approximately 1,789.27 revenue units, compared with 2,420.57 for the naïve baseline.

This represents an MAE reduction of approximately **26.1%** relative to the baseline.

**RMSE:** Linear regression achieved an RMSE of approximately 2,566.52, compared with 3,457.90 for the baseline.

This indicates that linear regression also performed better when larger prediction errors were given more weight.

### 6.4 What the Results Mean

The experiment shows that linear regression performed better than the naïve baseline on the evaluated Sample Superstore data.

This supports using linear regression in the current forecasting implementation.

However, this result does not prove that linear regression is the best possible forecasting method.

More advanced methods may perform better on datasets with stronger seasonality, nonlinear relationships or changing trends.

### 6.5 Final Comparison

| Aspect                         | Linear Regression | Naïve Baseline        |
| ------------------------------ | ----------------- | --------------------- |
| Learns regression coefficients | Yes               | No                    |
| Uses a mathematical model      | Yes               | Simple reference rule |
| Produces a 7-day forecast      | Yes               | Yes                   |
| Evaluated using MAE and RMSE   | Yes               | Yes                   |
| Lower error in this experiment | Yes               | No                    |

### Conclusion

Linear regression achieved better forecasting results than the naïve baseline in the documented experiment.

The comparison provides quantitative evidence of the model's performance and shows why evaluating an ML model against a simple reference method is important.

## 7. Automated Tests and Reproducibility

The forecasting implementation is covered by automated tests using Vitest.

Testing is performed in the shared `analytics-core` library. The backend also has tests for its analytical services and API routes.

### 7.1 Unit Tests

Unit tests check individual functions independently.

The forecasting test suite includes:

| Test file                          | Main purpose                         |
| ---------------------------------- | ------------------------------------ |
| `calculateDailyRevenue.test.js`    | Check daily revenue aggregation      |
| `prepareDailySeries.test.js`       | Check time-series preparation        |
| `splitTimeSeries.test.js`          | Check chronological data splitting   |
| `buildRegressionFeatures.test.js`  | Check regression feature preparation |
| `trainLinearRegression.test.js`    | Check regression model training      |
| `predictRevenue.test.js`           | Check revenue prediction             |
| `calculateNaiveForecast.test.js`   | Check naïve baseline predictions     |
| `calculateForecastMetrics.test.js` | Check error metrics                  |
| `evaluateForecast.test.js`         | Check forecasting evaluation         |
| `runForecast.test.js`              | Check the forecasting pipeline       |

These tests help verify that the individual parts of the forecasting process behave correctly.

### 7.2 Integration Testing

The project also includes:

`runForecast.integration.test.js`

Integration testing checks whether multiple parts of the forecasting pipeline work together correctly.

This is important because individual functions may pass their unit tests while problems still occur when they are combined.

## 8. ML Requirements Verification

This section summarizes how the forecasting implementation supports the official Machine Learning diploma requirements.

The complete Minimum and Maximum requirements audit is available in `ml_criterion_report.md`.

| Requirement ID | Requirement                                 | Forecasting implementation                                                                                          | Verification                                                             |
| -------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| MIN-01         | Apply an ML method                          | OLS Linear Regression implemented in JavaScript                                                                     | Run `runForecast()` or generate a forecast through the application       |
| MIN-02         | Dataset and Train/Validation/Test split     | Sample Superstore, 9,994 records, chronological 70/15/15 split                                                      | Check dataset description, split results and evaluation output           |
| MIN-03         | Data preprocessing and feature preparation  | CSV validation, date/amount normalization, daily revenue aggregation and regression features                        | Review preprocessing functions and validation results                    |
| MIN-04         | Training, model settings and evaluation     | OLS/SVD, seven-day horizon, MAE and RMSE, validation and test evaluation                                            | Review model output, experiment table and evaluation windows             |
| MIN-05         | Interactive ML interface                    | React forecasting screen and authenticated backend endpoint                                                         | Upload a CSV and generate a seven-day forecast                           |
| MIN-06         | Logging and error handling                  | Input validation and error handling are implemented; structured ML execution logging requires separate verification | Review backend logging, validation and error-handling implementation     |
| MIN-07         | Version control and reproducibility         | Git repositories, dependency tracking and README instructions                                                       | Check Git history, setup instructions and documented experiment settings |
| MIN-08         | ML documentation                            | This forecasting report describes the dataset, model, preprocessing, evaluation and usage                           | Review Sections 1–9                                                      |
| MAX-01         | Deployed interactive ML application         | Forecasting is available through the deployed web application                                                       | Run a forecast and inspect the evaluation results                        |
| MAX-02         | Optimization and model comparison           | OLS is compared with the Naïve Baseline; broader hyperparameter optimization is not implemented                     | Compare MAE and RMSE in Section 6                                        |
| MAX-04         | Automated testing and deployment            | Analytics Core CI, backend CI/CD and deployed frontend                                                              | Review GitHub Actions and backend deployment evidence                    |
| MAX-06         | Explainability and responsible ML           | Regression coefficients are available; limitations and data-bias considerations are documented                      | Review model output and Section 9                                        |
| MAX-07         | Automated tests and coverage ≥70%           | Forecasting unit and integration tests; reported statement coverage 99.30%                                          | Review test files and Vitest coverage evidence                           |
| MAX-08         | Visualizations and working demo             | Historical revenue, seven-day forecast and evaluation metrics                                                       | Open the forecasting dashboard                                           |
| MAX-09         | Compare approaches and suggest improvements | OLS vs Naïve comparison, performance discussion and future improvements                                             | Review Sections 6 and 9                                                  |

### Final Summary

The forecasting functionality includes a complete workflow from CSV data preparation to model training, evaluation and result visualization.

The implementation uses a shared JavaScript ML library to support both Client and Server computation modes.

The Sample Superstore experiment provides measurable evidence of forecasting performance. Unit and integration tests provide additional verification of the implementation.

The current solution satisfies the main forecasting-related Minimum requirements and supports several advanced ML criteria.

More advanced model optimization, experiment tracking and additional explainability methods remain outside the implemented forecasting scope.

[Sample Superstore Experiment](../experiments/README.md)

[Experiment Results](../experiments/results/superstore-forecast.json)
