import { DATE_FORMATS, normalizeDate } from "./normalizeDate.js";
import { AMOUNT_FORMATS, normalizeAmount } from "./normalizeAmount.js";

const MIN_COVERAGE = 0.95;
const MIN_ADVANTAGE = 0.05;

const DATE_VALUES = Object.values(DATE_FORMATS);
const AMOUNT_VALUES = Object.values(AMOUNT_FORMATS);

// Check whether a CSV cell contains a non-empty value.
function hasValue(value) {
  return value !== null && value !== undefined && String(value).trim() !== "";
}

// Check whether a normalized result is usable.
function isValidResult(result) {
  return result.status === "valid" || result.status === "negative";
}

// Evaluate how well each supported format matches the column.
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
        coverage: values.length === 0 ? 0 : validCount / values.length,
      };
    })
    .sort((a, b) => b.validCount - a.validCount);
}

// Detect a format only when one candidate has a clear advantage.
function detectColumnFormat(rows, column, formats, normalize) {
  if (!column) {
    return {
      status: "unavailable",
      suggestedFormat: null,
      candidates: [],
    };
  }

  const values = rows.map((row) => row?.[column]).filter(hasValue);

  if (values.length === 0) {
    return {
      status: "unrecognized",
      suggestedFormat: null,
      candidates: [],
    };
  }

  const candidates = evaluateFormats(values, formats, normalize);

  const best = candidates[0];
  const second = candidates[1];

  if (best.validCount === 0) {
    return {
      status: "unrecognized",
      suggestedFormat: null,
      candidates,
    };
  }

  const advantage = second ? best.coverage - second.coverage : best.coverage;

  // Low coverage suggests mixed formats or unsupported values.
  if (best.coverage < MIN_COVERAGE) {
    return {
      status: "mixed_or_invalid",
      suggestedFormat: null,
      candidates,
    };
  }

  // Similar scores mean the format cannot be chosen confidently.
  if (advantage < MIN_ADVANTAGE) {
    return {
      status: "ambiguous",
      suggestedFormat: null,
      candidates,
    };
  }

  return {
    status: "detected",
    suggestedFormat: best.format,
    candidates,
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
    date: detectColumnFormat(rows, mapping.date, DATE_VALUES, normalizeDate),
    amount: detectColumnFormat(
      rows,
      mapping.amount,
      AMOUNT_VALUES,
      normalizeAmount,
    ),
  };
}
