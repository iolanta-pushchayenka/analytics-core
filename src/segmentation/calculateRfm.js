const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

// Convert a normalized YYYY-MM-DD date into a UTC timestamp.
function parseIsoDate(date) {
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return null;
    }

    const timestamp = Date.parse(`${date}T00:00:00.000Z`);

    if (!Number.isFinite(timestamp)) {
        return null;
    }

    const normalizedDate = new Date(timestamp).toISOString().slice(0, 10);

    return normalizedDate === date ? timestamp : null;
}

// Calculate RFM features from rows prepared by validateDataset.
export function calculateRfm(preparedRows, mapping) {
    if (!Array.isArray(preparedRows)) {
        throw new Error("Prepared rows must be an array");
    }

    if (!mapping?.customerId || !mapping?.orderId) {
        throw new Error(
            "Customer ID and Order ID mappings are required for RFM"
        );
    }

    const exclusions = {
        invalidDate: 0,
        invalidAmount: 0,
        nonPositiveAmount: 0,
        missingCustomerId: 0,
        missingOrderId: 0
    };

    const usableRows = [];
    let referenceTimestamp = -Infinity;

    // Select records suitable for customer segmentation.
    for (const row of preparedRows) {
        const timestamp =
            row.dateStatus === "valid" ? parseIsoDate(row.date) : null;

        if (timestamp === null) {
            exclusions.invalidDate++;
            continue;
        }

        const amount = row.amountStatus === "valid" ? Number(row.amount) : NaN;

        if (!Number.isFinite(amount)) {
            exclusions.invalidAmount++;
            continue;
        }

        if (amount <= 0) {
            exclusions.nonPositiveAmount++;
            continue;
        }

        const customerId = String(row.customerId ?? "").trim();

        if (!customerId) {
            exclusions.missingCustomerId++;
            continue;
        }

        const orderId = String(row.orderId ?? "").trim();

        if (!orderId) {
            exclusions.missingOrderId++;
            continue;
        }

        usableRows.push({
            timestamp,
            amount,
            customerId,
            orderId
        });

        referenceTimestamp = Math.max(referenceTimestamp, timestamp);
    }

    if (usableRows.length === 0) {
        throw new Error("No eligible purchase records for RFM analysis");
    }

    const groups = new Map();

    // Group purchases by customer.
    for (const row of usableRows) {
        let customer = groups.get(row.customerId);

        if (!customer) {
            customer = {
                latestTimestamp: -Infinity,
                orderIds: new Set(),
                monetary: 0
            };

            groups.set(row.customerId, customer);
        }

        customer.latestTimestamp = Math.max(
            customer.latestTimestamp,
            row.timestamp
        );

        customer.orderIds.add(row.orderId);
        customer.monetary += row.amount;
    }

    // Build one RFM record per customer.
    const customers = [...groups.entries()]
        .map(([customerId, customer]) => ({
            customerId,
            recency: Math.round(
                (referenceTimestamp - customer.latestTimestamp) /
                    MILLISECONDS_PER_DAY
            ),
            frequency: customer.orderIds.size,
            monetary: customer.monetary
        }))
        .sort((a, b) => a.customerId.localeCompare(b.customerId));

    return {
        customers,
        report: {
            totalRows: preparedRows.length,
            eligibleRows: usableRows.length,
            excludedRows: preparedRows.length - usableRows.length,
            exclusions,
            customerCount: customers.length,
            referenceDate: new Date(referenceTimestamp)
                .toISOString()
                .slice(0, 10)
        }
    };
}
