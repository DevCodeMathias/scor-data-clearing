import amqp,{ type Channel, type ChannelModel, type Connection }  from 'amqplib'
import { loadRabbitConfigure, type rabbitConfigure } from './EnvironmentConfig..js'

interface  rabbitClientApplication{
    channel: amqp.Channel
}

export async  function rabbitClientApplication(): Promise<rabbitClientApplication>{ 

    const configures = loadRabbitConfigure(); 
    const connect = await amqp.connect(configures.url);
    const channel = await connect.createChannel();
    channel.prefetch(1);
    console.log("RabbitMQ connected");
    return {channel};
        
}
