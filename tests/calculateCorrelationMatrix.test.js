import { expect, it } from "vitest";
import { calculateCorrelationMatrix } from "../src/eda/calculateCorrelationMatrix.js";

it("returns an empty matrix for absent or malformed input", () => {
    const empty = { columns: [], matrix: [] };
    expect(calculateCorrelationMatrix()).toEqual(empty);
    expect(calculateCorrelationMatrix({ columns: ["x"], rows: {} })).toEqual(
        empty
    );
});

it("keeps pairs aligned and excludes missing, nonfinite, and nonnumeric values", () => {
    const columns = ["x", "y"];
    const rows = [
        { values: { x: -1, y: 2 } },
        { values: { x: 99 } },
        { values: { x: 0, y: 0 } },
        { values: { x: null, y: 100 } },
        { values: { x: 1, y: -2 } },
        { values: { x: Infinity, y: 4 } },
        { values: { x: "2", y: NaN } },
        {}
    ];
    const result = calculateCorrelationMatrix({ columns, rows });
    const [[xx, xy], [yx, yy]] = result.matrix;

    expect(result.columns).toEqual(columns);
    expect(xy).toMatchObject({ x: "x", y: "y", pairCount: 3 });
    expect(yx).toMatchObject({ x: "y", y: "x", pairCount: 3 });
    expect(xy.value).toBeCloseTo(-1);
    expect(yx.value).toBeCloseTo(-1);
    expect(xx.pairCount).toBe(4);
    expect(yy.pairCount).toBe(5);
    expect(xx.value).toBeCloseTo(1);
    expect(yy.value).toBeCloseTo(1);
});

it("reports zero correlation for varying but uncorrelated values", () => {
    const rows = [
        { values: { x: -1, y: 1 } },
        { values: { x: 0, y: -2 } },
        { values: { x: 1, y: 1 } }
    ];
    const { matrix } = calculateCorrelationMatrix({
        columns: ["x", "y"],
        rows
    });
    expect(matrix[0][1]).toEqual({ x: "x", y: "y", pairCount: 3, value: 0 });
});

it("reports null for constant values or fewer than three valid pairs", () => {
    const rows = [
        { values: { x: 1, constant: 5, sparse: 4 } },
        { values: { x: 2, constant: 5, sparse: 8 } },
        { values: { x: 3, constant: 5 } }
    ];
    const { matrix } = calculateCorrelationMatrix({
        columns: ["x", "constant", "sparse"],
        rows
    });
    expect(matrix[0][1]).toMatchObject({ pairCount: 3, value: null });
    expect(matrix[1][1]).toMatchObject({ pairCount: 3, value: null });
    expect(matrix[0][2]).toMatchObject({ pairCount: 2, value: null });
});

it("keeps known columns when the dataset has no rows", () => {
    expect(calculateCorrelationMatrix({ columns: ["x"], rows: [] })).toEqual({
        columns: ["x"],
        matrix: [[{ x: "x", y: "x", pairCount: 0, value: null }]]
    });
});
