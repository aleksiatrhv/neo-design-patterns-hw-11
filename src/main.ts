import * as fs from "fs/promises";
import { buildAccessLogChain } from "./chain/chains/AccessLogChain";
import { buildTransactionChain } from "./chain/chains/TransactionChain";
import { buildSystemErrorChain } from "./chain/chains/SystemErrorChain";
import { ProcessingMediator } from "./mediator/ProcessingMediator";
import { AccessLogWriter } from "./mediator/writers/AccessLogWriter";
import { TransactionWriter } from "./mediator/writers/TransactionWriter";
import { ErrorLogWriter } from "./mediator/writers/ErrorLogWriter";
import { RejectedWriter } from "./mediator/writers/RejectedWriter";
import { DataRecord, RecordType } from "./models/DataRecord";

const handlerMap: Record<RecordType, () => any> = {
  access_log: buildAccessLogChain,
  transaction: buildTransactionChain,
  system_error: buildSystemErrorChain,
};

async function main() {
  const raw = await fs.readFile("src/data/records.json", "utf-8");
  const records = JSON.parse(raw) as unknown;

  if (!Array.isArray(records)) {
    throw new Error("Input data must be an array of records");
  }

  await fs.mkdir("src/output", { recursive: true });

  const mediator = new ProcessingMediator(
    new AccessLogWriter(),
    new TransactionWriter(),
    new ErrorLogWriter(),
    new RejectedWriter()
  );

  let total = 0;
  let success = 0;
  let rejected = 0;

  for (const record of records) {
    total += 1;

    if (!record || typeof record !== "object") {
      mediator.onRejected({ type: "system_error", timestamp: "", level: "info", message: "" }, "Invalid record format");
      rejected += 1;
      continue;
    }

    const typed = record as DataRecord & { type?: string };
    const type = typeof typed.type === "string" ? typed.type : undefined;

    if (!type || !(type in handlerMap)) {
      mediator.onRejected(typed as DataRecord, "Invalid record type");
      rejected += 1;
      continue;
    }

    const handler = handlerMap[type as RecordType]();

    try {
      const processed = handler.handle(typed as DataRecord) as DataRecord;
      mediator.onSuccess(processed);
      success += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      mediator.onRejected(typed as DataRecord, message);
      rejected += 1;
    }
  }

  await mediator.finalize();

  console.log(`[INFO] Завантажено записів: ${total}`);
  console.log(`[INFO] Успішно оброблено: ${success}`);
  console.log(`[WARN] Відхилено з помилками: ${rejected}`);
  console.log(`[INFO] Звіт збережено у директорії src/output/`);
}

main().catch((error) => {
  console.error(`[ERROR] ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
