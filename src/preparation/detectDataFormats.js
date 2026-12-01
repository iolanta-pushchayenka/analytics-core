import { DATE_FORMATS, normalizeDate } from "./normalizeDate.js";
import { AMOUNT_FORMATS, normalizeAmount } from "./normalizeAmount.js";

const MIN_COVERAGE = 0.95;
const MIN_ADVANTAGE = 0.05;

const DATE_VALUES = Object.values(DATE_FORMATS);
const AMOUNT_VALUES = Object.values(AMOUNT_FORMATS);

// Prefer formats without thousands separators when results are equivalent.
const AMOUNT_PREFERENCE = [
    AMOUNT_FORMATS.DOT,
    AMOUNT_FORMATS.COMMA,
    AMOUNT_FORMATS.US,
    AMOUNT_FORMATS.EU_DOT,
    AMOUNT_FORMATS.EU_SPACE
];

// Check whether a CSV cell contains a non-empty value.
function hasValue(value) {
    return value !== null && value !== undefined && String(value).trim() !== "";
}

// Check whether a normalized result is usable.
function isValidResult(result) {
    return result.status === "valid" || result.status === "negative";
}

// Evaluate how well each format matches the column values.
function evaluateFormats(values, formats, normalize) {
    return formats
        .map((format) => {
            let validCount = 0;

            for (const value of values) {
                const result = normalize(value, format);

                if (isValidResult(result)) {
                    validCount++;
                }
            }

            return {
                format,
                validCount,
                totalCount: values.length,
                coverage: values.length === 0 ? 0 : validCount / values.length
            };
        })
        .sort((a, b) => b.validCount - a.validCount);
}

// Compare actual normalized values for equally ranked amount formats.
function resolveEquivalentAmountFormats(values, candidates) {
    const bestCoverage = candidates[0]?.coverage ?? 0;

    const tiedFormats = candidates
        .filter((candidate) => candidate.coverage === bestCoverage)
        .map((candidate) => candidate.format);

    if (tiedFormats.length < 2) {
        return null;
    }

    const referenceFormat = tiedFormats[0];

    for (const value of values) {
        const reference = normalizeAmount(value, referenceFormat);
        const referenceValid = isValidResult(reference);

        for (const format of tiedFormats.slice(1)) {
            const current = normalizeAmount(value, format);
            const currentValid = isValidResult(current);

            // Formats must recognize exactly the same records.
            if (referenceValid !== currentValid) {
                return null;
            }

            // Recognized values must have identical numeric meaning.
            if (referenceValid && reference.value !== current.value) {
                return null;
            }
        }
    }

    // Choose a deterministic format when interpretations match.
    return (
        AMOUNT_PREFERENCE.find((format) => tiedFormats.includes(format)) ?? null
    );
}

// Detect a format when the available evidence is sufficiently clear.
function detectColumnFormat(rows, column, formats, normalize, fieldType) {
    if (!column) {
        return {
            status: "unavailable",
            suggestedFormat: null,
            candidates: []
        };
    }

    const values = rows.map((row) => row?.[column]).filter(hasValue);

    if (values.length === 0) {
        return {
            status: "unrecognized",
            suggestedFormat: null,
            candidates: []
        };
    }

    const candidates = evaluateFormats(values, formats, normalize);

    const best = candidates[0];
    const second = candidates[1];

    if (best.validCount === 0) {
        return {
            status: "unrecognized",
            suggestedFormat: null,
            candidates
        };
    }

    const advantage = second ? best.coverage - second.coverage : best.coverage;

    // Low coverage suggests mixed or invalid values.
    if (best.coverage < MIN_COVERAGE) {
        return {
            status: "mixed_or_invalid",
            suggestedFormat: null,
            candidates
        };
    }

    // Resolve equivalent amount formats using normalized values.
    if (fieldType === "amount" && advantage < MIN_ADVANTAGE) {
        const equivalentFormat = resolveEquivalentAmountFormats(
            values,
            candidates
        );

        if (equivalentFormat) {
            return {
                status: "detected",
                suggestedFormat: equivalentFormat,
                candidates
            };
        }
    }

    // Similar scores with unresolved interpretations are ambiguous.
    if (advantage < MIN_ADVANTAGE) {
        return {
            status: "ambiguous",
            suggestedFormat: null,
            candidates
        };
    }

    return {
        status: "detected",
        suggestedFormat: best.format,
        candidates
    };
}

// Detect date and amount formats using shared normalization rules.
export function detectDataFormats(rows, mapping) {
    if (!Array.isArray(rows)) {
        throw new Error("Dataset rows must be an array");
    }

    if (!mapping || typeof mapping !== "object" || Array.isArray(mapping)) {
        throw new Error("Column mapping is required");
    }

    return {
        date: detectColumnFormat(
            rows,
            mapping.date,
            DATE_VALUES,
            normalizeDate,
            "date"
        ),
        amount: detectColumnFormat(
            rows,
            mapping.amount,
            AMOUNT_VALUES,
            normalizeAmount,
            "amount"
        )
    };
}
