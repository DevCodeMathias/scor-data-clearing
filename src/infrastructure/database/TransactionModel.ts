import mongoose from "mongoose";

const schema = new mongoose.Schema<Record<string, unknown>>(
  {},
  { strict: false }
);

export function TransactionModel(): mongoose.Model<Record<string, unknown>> {
    const transactionSchema  =  mongoose.models.Transaction ||
    mongoose.model<Record<string, unknown>>("normalized_transactions", schema)

  return transactionSchema
}
