
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { TransactionModel } from "../infrastructure/database/TransactionModel.js";
import { cnpjApiClient } from "./CnpjApiClient.js";

interface InputMessage {
  transactionId: string;
  cnpj: string;
  connectionId: string;
}

interface outputmessage{
  transactions: object[]| undefined,
  cnpj:string| undefined,
  accounts:object[] | undefined,
  company: object
}

interface envelope {
  _id: string;
  event: string;
  lastUpdate: Date;
  status: string;
  domainName: string;
  body: {
    connectionId: string;
    cnpj: string;
    pluggyItemId: string;
    collectedAt: string;
    accounts: object[];
    transactions: object[];
  };
  error: object | null;
  createdAt: Date;
  updatedAt: Date;
}

const serviceDir = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(serviceDir, "..", "..");

export async function ClearingService(payload: string,): Promise<outputmessage> {
  const message = JSON.parse(payload) as InputMessage;
  console.log(message)

  const transactionId = message.transactionId;
  const cnpj = message.cnpj;

  const model = await TransactionModel();
  const envelope = await model.findById(transactionId).lean<envelope>().exec() ;

  if(envelope == null){
    throw new Error('no data found');
  }

  await model.updateOne( 
    {_id: transactionId},
    {$set: {status: 'PROCESSING'}}
  )
  console.log('status updated');
  
  const cnpjData = await cnpjApiClient(cnpj);
  
  if(!cnpjData){
    console.log('no company data found');
  };

 const outputMessage: outputmessage = {
   transactions: envelope?.body.transactions,
    cnpj: envelope?.body.cnpj,
    accounts: envelope?.body.accounts,
    company: cnpjData
  }

  
  
  await model.updateOne( 
    {_id: transactionId},
    {$set: {comapany:cnpjData}}
  )

  await model.updateOne( 
  {_id: transactionId},
  {$set: {status: 'PROCESSED'}})

    await model.updateOne(
    { _id: transactionId },
    {
      $set: {
        "body.company": cnpjData
      }
    }
  );

  await model.updateOne( 
    {_id: transactionId},
    {$set: {updatedAt:new Date()
    .toISOString()
    .replace('Z', '+00:00')}}
  )

  return outputMessage;
}
  
  
