import { describe, expect, it } from "vitest";
import { detectDataFormats } from "../src/preparation/detectDataFormats.js";

const mapping = {
    date: "Date",
    amount: "Sales"
};

// Build CSV records from date and amount values.
function createRows(dates, amounts) {
    return dates.map((date, index) => ({
        Date: date,
        Sales: amounts[index]
    }));
}

describe("detectDataFormats", () => {
    // Detect European day-first dates when they are unambiguous.
    it("detects DMY_SLASH dates", () => {
        const rows = createRows(
            ["15/11/2026", "20/11/2026", "25/11/2026"],
            ["100", "200", "300"]
        );

        const result = detectDataFormats(rows, mapping);

        expect(result.date.status).toBe("detected");
        expect(result.date.suggestedFormat).toBe("DMY_SLASH");
        expect(result.date.candidates[0].coverage).toBe(1);
    });

    // Detect ISO-style date strings.
    it("detects YMD_DASH dates", () => {
        const rows = createRows(
            ["2026-01-15", "2026-02-20", "2026-03-25"],
            ["100", "200", "300"]
        );

        const result = detectDataFormats(rows, mapping);

        expect(result.date.status).toBe("detected");
        expect(result.date.suggestedFormat).toBe("YMD_DASH");
    });

    // Do not guess when both date interpretations are possible.
    it("reports ambiguous dates", () => {
        const rows = createRows(
            ["05/06/2026", "07/08/2026", "09/10/2026"],
            ["100", "200", "300"]
        );

        const result = detectDataFormats(rows, mapping);

        expect(result.date.status).toBe("ambiguous");
        expect(result.date.suggestedFormat).toBeNull();
    });

    // Detect mixed or invalid date values.
    it("reports mixed date formats", () => {
        const rows = createRows(
            ["2026-01-15", "20/02/2026", "2026-03-25"],
            ["100", "200", "300"]
        );

        const result = detectDataFormats(rows, mapping);

        expect(result.date.status).toBe("mixed_or_invalid");
        expect(result.date.suggestedFormat).toBeNull();
    });

    // Detect US-style amounts with thousands separators.
    it("detects US amount format", () => {
        const rows = createRows(
            ["2026-01-01", "2026-01-02"],
            ["1,234.56", "2,500.75"]
        );

        const result = detectDataFormats(rows, mapping);

        expect(result.amount.status).toBe("detected");
        expect(result.amount.suggestedFormat).toBe("us");
    });

    // Plain integers can safely use the DOT format.
    it("detects DOT for plain integers", () => {
        const rows = createRows(["2026-01-01", "2026-01-02"], ["100", "200"]);

        const result = detectDataFormats(rows, mapping);

        expect(result.amount.status).toBe("detected");
        expect(result.amount.suggestedFormat).toBe("dot");
    });

    // DOT and US are equivalent for ungrouped decimal-point values.
    it("resolves equivalent DOT and US formats", () => {
        const rows = createRows(
            ["2026-01-01", "2026-01-02", "2026-01-03"],
            ["100.50", "250.75", "1234.56"]
        );

        const result = detectDataFormats(rows, mapping);

        expect(result.amount.status).toBe("detected");
        expect(result.amount.suggestedFormat).toBe("dot");
    });

    // Do not guess when a dot may represent thousands.
    it("keeps potentially ambiguous thousands separators", () => {
        const rows = createRows(
            ["2026-01-01", "2026-01-02"],
            ["1.250", "2.500"]
        );

        const result = detectDataFormats(rows, mapping);

        expect(result.amount.status).toBe("ambiguous");
        expect(result.amount.suggestedFormat).toBeNull();
    });

    // Date ambiguity must remain unchanged.
    it("does not automatically resolve ambiguous dates", () => {
        const rows = createRows(
            ["05/06/2026", "07/08/2026"],
            ["100.50", "200.75"]
        );

        const result = detectDataFormats(rows, mapping);

        expect(result.date.status).toBe("ambiguous");
        expect(result.date.suggestedFormat).toBeNull();
    });

    // Handle empty data without selecting a format.
    it("reports unrecognized formats for empty rows", () => {
        const result = detectDataFormats([], mapping);

        expect(result.date.status).toBe("unrecognized");
        expect(result.amount.status).toBe("unrecognized");
    });

    // Reject invalid input instead of silently processing it.
    it("rejects invalid dataset structure", () => {
        expect(() => detectDataFormats(null, mapping)).toThrow(
            "Dataset rows must be an array"
        );
    });

    // Equivalent DOT and US formats can contain up to six decimal places.
    it("detects DOT for equivalent amounts with six decimal places", () => {
        const rows = createRows(
            ["2026-01-01", "2026-01-02"],
            ["100.123456", "250.500"]
        );

        const result = detectDataFormats(rows, mapping);

        expect(result.amount.status).toBe("detected");
        expect(result.amount.suggestedFormat).toBe("dot");
    });

    // Different numeric interpretations must require confirmation.
    it("keeps formats ambiguous when normalized amounts differ", () => {
        const rows = createRows(
            ["2026-01-01", "2026-01-02"],
            ["1.250", "2.500"]
        );

        const result = detectDataFormats(rows, mapping);

        expect(result.amount.status).toBe("ambiguous");
        expect(result.amount.suggestedFormat).toBeNull();
    });

    // Negative decimal amounts are supported by the same equivalence rules.
    it("detects DOT for equivalent negative amounts", () => {
        const rows = createRows(
            ["2026-01-01", "2026-01-02"],
            ["-100.123456", "250.50"]
        );

        const result = detectDataFormats(rows, mapping);

        expect(result.amount.status).toBe("detected");
        expect(result.amount.suggestedFormat).toBe("dot");
    });
});
