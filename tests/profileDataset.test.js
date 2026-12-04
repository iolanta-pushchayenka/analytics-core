import { expect, it } from "vitest";
import { profileDataset } from "../src/preparation/profileDataset.js";

it("counts mapped values and preserves meaningful differences between identifiers", () => {
    const columns = ["Date", "Sales", "Customer", "Notes"];
    const mapping = { date: "Date", amount: "Sales", customerId: "Customer" };
    const rows = [
        { Date: "2026-01-01", Sales: "0", Customer: " 001 " },
        { Date: " ", Sales: "-5", Customer: "001" },
        { Sales: null, Customer: "1" },
        { Date: "2026-01-02", Sales: " ", Customer: " " }
    ];

    expect(profileDataset(rows, columns, mapping)).toEqual({
        totalRows: 4,
        totalColumns: 4,
        unmappedColumnCount: 1,
        mappedFields: {
            date: { column: "Date", missingCount: 2, nonemptyCount: 2 },
            amount: { column: "Sales", missingCount: 2, nonemptyCount: 2 },
            customerId: {
                column: "Customer",
                missingCount: 1,
                nonemptyCount: 3,
                distinctNonemptyCount: 2
            }
        }
    });
});
