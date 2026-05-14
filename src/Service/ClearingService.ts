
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

export async function ClearingService(payload: string,) {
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
    {$set: {status: 'CLEARING'}}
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

  const processedTransactions = outputMessage.transactions ?? [];
  const outputDir = join(projectRoot, "output message");
  const outputFilePath = join(outputDir, `transactions-${transactionId}.json`);

  await mkdir(outputDir, { recursive: true });
  await writeFile(outputFilePath, JSON.stringify(processedTransactions, null, 2), "utf-8");

  //normalizar o que ta no banco de dados 
  //escrever na minha maquina o qu acontece
  //mandar para uma fila 


  console.log(JSON.stringify(outputMessage, null, 2));
  console.log(`output written to ${outputFilePath}`);

  await model.updateOne( 
    {_id: transactionId},
    {$set: {updatedAt:new Date()
    .toISOString()
    .replace('Z', '+00:00')}}
  )
}
  
  
