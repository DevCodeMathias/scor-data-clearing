import { OpenConnectionToMongo } from "../infrastructure/config/MongoDbConnection.js";
import { loadRabbitConfigure, loadMongoDbConfigure } from "../infrastructure/config/EnvironmentConfig..js";
import { rabbitClientApplication } from "../infrastructure/config/ConfigureRabbitClient.js";
import { ClearingService } from "../Service/ClearingService.js";
import { buffer } from "node:stream/consumers";


export async function handler(){

    const rabbitConfigure = loadRabbitConfigure();
    const mongoDbConfigure = loadMongoDbConfigure();
    
    
    const  rabbitApplication = await rabbitClientApplication();
    await  OpenConnectionToMongo(mongoDbConfigure.connectionString,mongoDbConfigure.dbName)


    await rabbitApplication.channel.assertExchange(
     rabbitConfigure.Exchange,
     'topic',
     {durable: true}

    );

    await rabbitApplication.channel.assertQueue(rabbitConfigure.inputQueue,
        {
            durable: true
        });

    await rabbitApplication.channel.assertQueue(rabbitConfigure.outputQueue,
        {
            durable: true
        });
    
    await rabbitApplication.channel.bindQueue(
        rabbitConfigure.outputQueue,
        rabbitConfigure.Exchange,
        rabbitConfigure.publishRoutingKey

    );


    rabbitApplication.channel.consume(rabbitConfigure.inputQueue, async (msg) =>{
        if (!msg) {
            return;
        }
        console.log('message received');

        const content = msg.content.toString('utf-8');

        try {
           const output = await ClearingService(content);
            rabbitApplication.channel.ack(msg);
            console.log('send to queue')
            rabbitApplication.channel.sendToQueue(
                rabbitConfigure.outputQueue,
                Buffer.from(JSON.stringify(output)),
                {persistent:true}
            )

        } catch (error) {
            console.error('failed to process message', error);
            rabbitApplication.channel.nack(msg, false, false);
        }
    })
};
