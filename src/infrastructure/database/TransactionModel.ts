import mongoose from "mongoose";
import { loadMongoDbConfigure } from "../config/EnvironmentConfig..js";

const schema = new mongoose.Schema<Record<string, unknown>>(
  {},
  { strict: false }
);

export function TransactionModel(): mongoose.Model<Record<string, unknown>> {
    const configure = loadMongoDbConfigure(); 
    const transactionSchema  =  mongoose.models.Transaction ||
    mongoose.model<Record<string, unknown>>(configure.collection, schema)

  return transactionSchema
}
