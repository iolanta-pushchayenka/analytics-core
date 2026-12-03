import { runForecast } from "../src/index.js";
import { readFileSync, writeFileSync } from "node:fs";
import { parseCsv } from "../src/preparation/parseCsv.js";
import { validateDataset } from "../src/preparation/validateDataset.js";
import { selectAnalysisRows } from "../src/preparation/buildAnalysisEligibility.js";

/**
 * Load and parse the Sample Superstore dataset.
 */
async function runSuperstoreExperiment() {
    const filePath = new URL("./data/Sample_Superstore.csv", import.meta.url);

    const csvText = readFileSync(filePath, "utf8");

    // Parse the complete CSV using the shared parser.
    const { columns, rows, meta } = await parseCsv(csvText);

    // Map Sample Superstore columns to our analytics fields.
    const mapping = {
        date: "Order Date",
        amount: "Sales",
        customerId: "Customer ID",
        orderId: "Order ID",
        category: "Category"
    };

    // Define the known CSV date and amount formats.
    const formats = {
        date: "DMY_SLASH",
        amount: "dot",
        twoDigitYearCentury: 2000
    };

    // Normalize sales and generate the data quality report.
    const preparation = validateDataset(rows, columns, mapping, formats);

    console.log("Data Quality Report:", preparation.report);

    console.log("Data integrity:", preparation.integrity);

    console.log("Sample Superstore forecasting experiment");

    console.log("Columns:", columns);
    console.log("Total rows:", rows.length);
    console.log("CSV delimiter:", meta.delimiter);

    // Select normalized sales rows suitable for forecasting.
    const forecastRows = selectAnalysisRows(preparation, "dailySalesTrends");

    // Run the complete forecasting pipeline on eligible sales records.
    const forecastResult = runForecast(forecastRows.rows);

    // Save the reproducible forecasting experiment results.
    const experimentResult = {
        dataset: "Sample Superstore",
        inputRows: rows.length,
        eligibleRows: forecastRows.rows.length,
        preparationReport: preparation.report,
        integrity: preparation.integrity,
        forecasting: forecastResult
    };

    const outputPath = new URL(
        "./results/superstore-forecast.json",
        import.meta.url
    );

    writeFileSync(
        outputPath,
        JSON.stringify(experimentResult, null, 2),
        "utf8"
    );

    console.log("Experiment results saved successfully.");

    // Print the forecasting results.
    console.log("Time series quality:", forecastResult.dataQuality);
    console.log("Train/Validation/Test:", forecastResult.split);
    console.log("Validation:", forecastResult.evaluation.validation);
    console.log("Test:", forecastResult.evaluation.test);
    console.log("Final 7-day forecast:", forecastResult.finalForecast);

    console.log("Eligible rows:", experimentResult.eligibleRows);
}

runSuperstoreExperiment().catch((error) => {
    console.error("Experiment failed:", error.message);
    process.exitCode = 1;
});
