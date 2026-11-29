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
        coverage: values.length === 0 ? 0 : validCount / values.length,
      };
    })
    .sort((a, b) => b.validCount - a.validCount);
}

// Resolve only clearly equivalent amount-format matches.
function resolveEquivalentAmountFormats(values, candidates) {
  const bestCoverage = candidates[0]?.coverage ?? 0;

  const tiedFormats = candidates
    .filter((candidate) => candidate.coverage === bestCoverage)
    .map((candidate) => candidate.format);

  // Plain integers have no decimal or thousands separators.
  const allIntegers = values.every((value) =>
    /^[+-]?\d+$/.test(String(value).trim()),
  );

  if (allIntegers && tiedFormats.includes(AMOUNT_FORMATS.DOT)) {
    return AMOUNT_FORMATS.DOT;
  }

  // Decimal-point values with one or two fractional digits.
  const allPlainDecimals = values.every((value) =>
    /^[+-]?\d+(?:\.\d{1,2})?$/.test(String(value).trim()),
  );

  if (!allPlainDecimals) {
    return null;
  }

  // DOT and US interpret these ungrouped values identically.
  const onlyDotAndUs =
    tiedFormats.length === 2 &&
    tiedFormats.includes(AMOUNT_FORMATS.DOT) &&
    tiedFormats.includes(AMOUNT_FORMATS.US);

  return onlyDotAndUs ? AMOUNT_FORMATS.DOT : null;
}

// Detect a format when the available evidence is sufficiently clear.
function detectColumnFormat(rows, column, formats, normalize, fieldType) {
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

  // Low coverage suggests mixed or invalid values.
  if (best.coverage < MIN_COVERAGE) {
    return {
      status: "mixed_or_invalid",
      suggestedFormat: null,
      candidates,
    };
  }

  // Check safe equivalence cases for amount formats.
  if (fieldType === "amount" && advantage < MIN_ADVANTAGE) {
    const equivalentFormat = resolveEquivalentAmountFormats(values, candidates);

    if (equivalentFormat) {
      return {
        status: "detected",
        suggestedFormat: equivalentFormat,
        candidates,
      };
    }
  }

  // Similar scores with unresolved interpretations are ambiguous.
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
    date: detectColumnFormat(
      rows,
      mapping.date,
      DATE_VALUES,
      normalizeDate,
      "date",
    ),
    amount: detectColumnFormat(
      rows,
      mapping.amount,
      AMOUNT_VALUES,
      normalizeAmount,
      "amount",
    ),
  };
}
