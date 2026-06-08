import { DataRecord, RecordType } from "../models/DataRecord";
import { AccessLogWriter } from "./writers/AccessLogWriter";
import { TransactionWriter } from "./writers/TransactionWriter";
import { ErrorLogWriter } from "./writers/ErrorLogWriter";
import { RejectedWriter } from "./writers/RejectedWriter";

interface Writer {
  write(record: DataRecord): void;
  finalize(): Promise<void>;
}

export class ProcessingMediator {
  private writerMap: Record<RecordType, Writer>;
  private rejectedWriter: RejectedWriter;

  constructor(
    accessLogWriter: AccessLogWriter,
    transactionWriter: TransactionWriter,
    errorLogWriter: ErrorLogWriter,
    rejectedWriter: RejectedWriter
  ) {
    this.writerMap = {
      access_log: accessLogWriter,
      transaction: transactionWriter,
      system_error: errorLogWriter,
    };
    this.rejectedWriter = rejectedWriter;
  }

  onSuccess(record: DataRecord) {
    const writer = this.writerMap[record.type];

    if (!writer) {
      throw new Error(`No writer configured for type: ${record.type}`);
    }

    writer.write(record);
  }

  onRejected(original: DataRecord, error: string) {
    this.rejectedWriter.write(original, error);
  }

  async finalize() {
    await Promise.all([
      ...Object.values(this.writerMap).map((writer) => writer.finalize()),
      this.rejectedWriter.finalize(),
    ]);
  }
}
