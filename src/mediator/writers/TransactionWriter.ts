import { TransactionRecord } from "../../models/DataRecord";
import * as fs from "fs/promises";

export class TransactionWriter {
  private lines: string[] = ["timestamp,amount,currency"];

  write(record: TransactionRecord) {
    const amount =
      typeof record.amount === "string"
        ? parseFloat(record.amount)
        : record.amount;

    if (typeof amount !== "number" || isNaN(amount)) {
      throw new Error("Invalid amount");
    }

    const formattedAmount = amount.toFixed(2);
    this.lines.push(`${record.timestamp},${formattedAmount},${record.currency}`);
  }

  async finalize() {
    await fs.writeFile("src/output/transactions.csv", this.lines.join("\n"));
  }
}
