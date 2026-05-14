import amqp from 'amqplib';
import {loadRabbitConfigure} from './infrastructure/config/EnvironmentConfig..js';
import { handler } from './application/handler.js';

interface WorkerAplication { 
  start(): Promise<void>
  stop(): Promise<void>
}


async function bootstrap(): Promise<void>{ 
  const app = aplicationRunner();
  await app.start();
  //app.stop();
  
}

function aplicationRunner(): WorkerAplication {
  return { 
    async start() {
      console.log('starting....');

      await handler();

    },

    async stop() {}

  }
} 

bootstrap().catch((error) => {
  console.error('failed to bootstrap application', error);
  process.exitCode = 1;
 
});
