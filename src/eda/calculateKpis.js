// Calculate total signed revenue using exact decimal arithmetic.
export function calculateTotalRevenue(rows) {
    let total = 0n;

    for (const row of rows) {
        const negative = row.amount.startsWith("-");
        const [integer, fraction = ""] = row.amount
            .replace(/^-/, "")
            .split(".");

        const units =
            BigInt(integer) * 1000000n + BigInt(fraction.padEnd(6, "0"));

        total += negative ? -units : units;
    }

    const negative = total < 0n;
    const absolute = negative ? -total : total;

    const whole = absolute / 1000000n;
    const decimals = (absolute % 1000000n)
        .toString()
        .padStart(6, "0")
        .replace(/0+$/, "");

    return `${negative ? "-" : ""}${whole}${decimals ? "." + decimals : ""}`;
}

// Count unique orders among records with valid amounts.
export function calculateNumberOfOrders(rows) {
    const orderIds = new Set();

    for (const row of rows) {
        if (row.orderId !== null) {
            orderIds.add(row.orderId);
        }
    }

    return orderIds.size;
}

// Calculate average order value with exact decimal arithmetic.
export function calculateAverageOrderValue(rows) {
    const orderRows = rows.filter((row) => row.orderId !== null);

    const numberOfOrders = calculateNumberOfOrders(orderRows);

    if (numberOfOrders === 0) {
        return null;
    }

    const revenue = calculateTotalRevenue(orderRows);

    const negative = revenue.startsWith("-");
    const [integer, fraction = ""] = revenue.replace("-", "").split(".");

    const totalUnits =
        BigInt(integer) * 1000000n + BigInt(fraction.padEnd(6, "0"));

    const divisor = BigInt(numberOfOrders) * 10000n;
    const averageCents = (totalUnits + divisor / 2n) / divisor;

    const whole = averageCents / 100n;
    const cents = (averageCents % 100n).toString().padStart(2, "0");

    const sign = negative && averageCents !== 0n ? "-" : "";

    return `${sign}${whole}.${cents}`;
}

// Count unique customers among records with valid amounts.
export function calculateUniqueCustomers(rows) {
    const customerIds = new Set();

    for (const row of rows) {
        if (row.customerId !== null) {
            customerIds.add(row.customerId);
        }
    }

    return customerIds.size;
}
