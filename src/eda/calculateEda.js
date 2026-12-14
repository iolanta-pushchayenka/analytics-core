import { selectAnalysisRows } from "../preparation/buildAnalysisEligibility.js";

import {
    calculateTotalRevenue,
    calculateNumberOfOrders,
    calculateAverageOrderValue,
    calculateUniqueCustomers
} from "./calculateKpis.js";

import { calculateMonthlyKpiChanges } from "./calculateMonthlyKpiChanges.js";
import { calculateMonthlySales } from "./calculateMonthlySales.js";
import { calculateDailySales } from "./calculateDailySales.js";
import { calculateSalesPerformanceHeatmap } from "./calculateSalesPerformanceHeatmap.js";
import { calculateSalesByCategory } from "./calculateSalesByCategory.js";
import { calculateMonthlySalesByCategory } from "./calculateMonthlySalesByCategory.js";
import { calculateDailySalesByCategory } from "./calculateDailySalesByCategory.js";
import { calculateSalesDistribution } from "./calculateSalesDistribution.js";
import { buildCorrelationAnalysis } from "./buildCorrelationAnalysis.js";
import { calculateRevenueConcentration } from "./calculateRevenueConcentration.js";

// Calculate all EDA results using shared JavaScript algorithms.
export function calculateEda({ result, mapping, columns = [], fullRows = [] }) {
    if (!result || !mapping) {
        throw new Error("Validated dataset and column mapping are required.");
    }

    // Select valid records for sales and customer KPIs.
    const sales = selectAnalysisRows(result, "overallNetSales");
    const customers = selectAnalysisRows(result, "customerLinkedSales");

    const salesRows = sales.status === "available" ? sales.rows : [];
    const customerRows = customers.status === "available" ? customers.rows : [];

    // Calculate business KPIs.
    const totalRevenue =
        sales.status === "available" ? calculateTotalRevenue(salesRows) : null;

    const numberOfOrders =
        mapping.orderId && sales.status === "available"
            ? calculateNumberOfOrders(salesRows)
            : null;

    const averageOrderValue =
        mapping.orderId && sales.status === "available"
            ? calculateAverageOrderValue(salesRows)
            : null;

    const uniqueCustomers =
        customers.status === "available"
            ? calculateUniqueCustomers(customerRows)
            : null;

    // Calculate customer revenue concentration including returns.
    const revenueConcentration =
        result.integrity?.status === "passed"
            ? calculateRevenueConcentration(result.preparedRows, mapping)
            : { status: "unavailable", reason: "integrity_not_passed" };

    // Calculate dated sales and KPI changes.
    const datedSales = selectAnalysisRows(result, "dailySalesTrends");

    const monthlySales =
        datedSales.status === "available"
            ? calculateMonthlySales(datedSales.rows)
            : [];

    const dailySales =
        datedSales.status === "available"
            ? calculateDailySales(datedSales.rows)
            : [];

    const monthlyChanges =
        datedSales.status === "available"
            ? calculateMonthlyKpiChanges(datedSales.rows, mapping)
            : null;

    // Build the calendar heatmap using prepared daily revenue.
    const salesPerformanceHeatmap =
        calculateSalesPerformanceHeatmap(dailySales);

    // Calculate revenue grouped by category.
    const categorySales = selectAnalysisRows(result, "salesByCategory");

    const salesByCategory =
        categorySales.status === "available"
            ? calculateSalesByCategory(categorySales.rows)
            : [];

    // Calculate monthly revenue for each category using dated sales rows.
    const monthlySalesByCategory =
        categorySales.status === "available"
            ? calculateMonthlySalesByCategory(categorySales.rows)
            : [];

    // Calculate daily revenue for each category using dated sales rows.
    const dailySalesByCategory =
        categorySales.status === "available"
            ? calculateDailySalesByCategory(categorySales.rows)
            : [];

    // Calculate distribution of validated sales amounts.
    const salesDistribution = calculateSalesDistribution(salesRows);

    // Keep correlation analysis for compatibility with existing consumers.
    const correlationAnalysis = buildCorrelationAnalysis({
        columns,
        rows: fullRows,
        mapping
    });

    // Return everything the analytics dashboard needs.
    return {
        totalRevenue,
        numberOfOrders,
        averageOrderValue,
        uniqueCustomers,
        revenueConcentration,
        monthlyChanges,
        monthlySales,
        dailySales,
        salesPerformanceHeatmap,
        salesByCategory,
        monthlySalesByCategory,
        dailySalesByCategory,
        salesDistribution,
        correlationAnalysis
    };
}
