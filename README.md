# scor-data-clearing-worker

Worker Node.js + TypeScript para integracao com RabbitMQ usando `exchange` do tipo `topic`.

## Visao Geral

Este projeto segue o fluxo:

```text
Produtor -> Exchange (topic) -> Binding por routing key -> Fila -> Consumidor
```

No RabbitMQ, a publicacao acontece no `exchange`, nao diretamente na fila.
A fila recebe a mensagem porque existe um `bind` entre ela e o `exchange`, usando uma `routing key`.

## Arquitetura

O arquivo principal esta em `src/index.ts`.

Durante o `start()` da aplicacao, o worker:

1. Abre conexao com o RabbitMQ.
2. Cria um `channel`.
3. Garante a existencia do `exchange` do tipo `topic`.
4. Garante a existencia da fila.
5. Faz o `bind` da fila com a `routing key` de consumo.
6. Inicia o consumo da fila.
7. Processa a mensagem recebida.
8. Publica um novo evento no `exchange` com outra `routing key`.

## Configuracao

As configuracoes sao lidas por variaveis de ambiente:

```env
RABBITMQ_URL=amqp://localhost
RABBITMQ_EXCHANGE=score.events
RABBITMQ_QUEUE=score.data.clearing
RABBITMQ_CONSUME_KEY=score.clearing.request
RABBITMQ_PUBLISH_KEY=score.clearing.result
RABBITMQ_PREFETCH=10
```

### Significado de cada variavel

- `RABBITMQ_URL`: endereco de conexao com o RabbitMQ.
- `RABBITMQ_EXCHANGE`: nome do exchange onde as mensagens sao publicadas.
- `RABBITMQ_QUEUE`: nome da fila consumida pelo worker.
- `RABBITMQ_CONSUME_KEY`: routing key usada no bind da fila.
- `RABBITMQ_PUBLISH_KEY`: routing key usada para publicar a mensagem de saida.
- `RABBITMQ_PREFETCH`: quantidade de mensagens que o worker pode receber antes de confirmar processamento.

## Como Funciona o Topic Exchange

O `topic exchange` roteia mensagens com base na `routing key`.

Exemplos:

- Mensagem publicada com `score.clearing.request`
- Fila bindada com `score.clearing.request`
- Resultado: a fila recebe a mensagem

Voce tambem pode usar curingas:

- `score.*.request`
- `score.#`

Regras:

- `*` corresponde a exatamente uma palavra
- `#` corresponde a zero ou mais palavras

## Fluxo Atual do Worker

### Consumo

O worker consome mensagens da fila configurada em `RABBITMQ_QUEUE`.

Ao receber uma mensagem:

1. Le o conteudo com `message.content.toString('utf-8')`
2. Executa o handler de negocio
3. Publica um novo evento no exchange
4. Confirma a mensagem com `ack`

Se ocorrer erro:

1. O worker faz `nack`
2. A mensagem pode voltar para a fila para nova tentativa

## Como Consumir Mensagens de uma Fila

No RabbitMQ, o consumidor escuta uma fila, nao o `exchange`.
Neste projeto, a fila recebe mensagens porque antes existe um `bind` entre:

- `exchange`: `score.events`
- `queue`: `score.data.clearing`
- `routing key`: `score.clearing.request`

O passo a passo para consumir e:

1. Abrir conexao com o RabbitMQ
2. Criar um `channel`
3. Garantir o `exchange`
4. Garantir a fila
5. Fazer o `bind` da fila com a `routing key`
6. Definir `prefetch`, se quiser limitar concorrencia
7. Chamar `channel.consume(...)`
8. Fazer `ack` quando processar com sucesso
9. Fazer `nack` quando houver erro

### Exemplo completo com `amqplib`

```ts
import amqp from 'amqplib';

const rabbitUrl = process.env.RABBITMQ_URL ?? 'amqp://localhost';
const exchange = process.env.RABBITMQ_EXCHANGE ?? 'score.events';
const queue = process.env.RABBITMQ_QUEUE ?? 'score.data.clearing';
const consumeKey = process.env.RABBITMQ_CONSUME_KEY ?? 'score.clearing.request';
const prefetch = Number.parseInt(process.env.RABBITMQ_PREFETCH ?? '10', 10);

async function consumeMessages(): Promise<void> {
  const connection = await amqp.connect(rabbitUrl);
  const channel = await connection.createChannel();

  await channel.assertExchange(exchange, 'topic', { durable: true });
  await channel.assertQueue(queue, { durable: true });
  await channel.bindQueue(queue, exchange, consumeKey);
  await channel.prefetch(prefetch);

  await channel.consume(queue, async (message) => {
    if (!message) {
      return;
    }

    try {
      const content = message.content.toString('utf-8');
      const payload = JSON.parse(content);

      console.log('Mensagem recebida:', payload);

      // Coloque aqui a regra de negocio do worker.

      channel.ack(message);
    } catch (error) {
      console.error('Erro ao processar mensagem:', error);
      channel.nack(message, false, true);
    }
  });
}

consumeMessages().catch((error) => {
  console.error('Erro ao iniciar consumidor:', error);
});
```

### O que cada parte faz

- `assertExchange`: garante que o `exchange` existe.
- `assertQueue`: garante que a fila existe.
- `bindQueue`: conecta a fila ao `exchange` usando a `routing key`.
- `prefetch`: limita quantas mensagens o worker recebe sem confirmar.
- `consume`: inicia o listener da fila.
- `ack`: confirma que a mensagem foi processada.
- `nack`: informa falha; com `requeue=true`, a mensagem volta para a fila.

### Quando consumir direto da fila

Se a fila ja existir e o bind ja tiver sido criado por outra aplicacao ou pela infraestrutura, o consumidor pode usar apenas:

```ts
await channel.consume('score.data.clearing', async (message) => {
  if (!message) {
    return;
  }

  const content = message.content.toString('utf-8');
  console.log(content);
  channel.ack(message);
});
```

Isso funciona quando voce quer somente ler da fila existente.
Mas, no fluxo deste projeto, o mais seguro e garantir tambem o `exchange`, a fila e o `bind`.

## Exemplo de Fluxo

### Publicacao de entrada

Uma aplicacao publica no exchange:

- exchange: `score.events`
- routing key: `score.clearing.request`
- payload:

```json
{
  "proposalId": "123",
  "document": "99999999999"
}
```

### Recebimento na fila

A fila `score.data.clearing` recebe essa mensagem porque foi bindada com:

- exchange: `score.events`
- routing key: `score.clearing.request`

### Publicacao de saida

Depois do processamento, o worker publica outro evento:

- exchange: `score.events`
- routing key: `score.clearing.result`

Payload exemplo:

```json
{
  "status": "processed",
  "receivedAt": "2026-05-04T22:00:00.000Z",
  "originalMessage": "{\"proposalId\":\"123\",\"document\":\"99999999999\"}"
}
```

## Trechos Importantes do Codigo

### Criacao do exchange

```ts
await activeChannel.assertExchange(config.exchangeName, config.exchangeType, { durable: true });
```

### Criacao da fila

```ts
await activeChannel.assertQueue(config.queueName, { durable: true });
```

### Bind entre fila e exchange

```ts
await activeChannel.bindQueue(config.queueName, config.exchangeName, config.consumeRoutingKey);
```

### Publicacao no topic

```ts
channel.publish(exchangeName, routingKey, body, { persistent: true });
```

## Como Rodar

Instalar dependencias:

```bash
npm install
```

Rodar em desenvolvimento:

```bash
npm run dev
```

Gerar build:

```bash
npm run build
```

Executar build:

```bash
npm start
```

## Exemplo com Docker do RabbitMQ

Se quiser subir RabbitMQ localmente:

```bash
docker run -d --hostname rabbit --name rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:3-management
```

Painel web:

- URL: `http://localhost:15672`
- usuario: `guest`
- senha: `guest`

## Boas Praticas

- Publice sempre no `exchange`, nao na fila.
- Use `topic` quando precisar flexibilidade com `routing keys`.
- Use nomes de routing key padronizados, por exemplo: `dominio.contexto.acao`.
- Configure filas como `durable` para manter resiliencia.
- Publique mensagens com `persistent: true` quando precisar maior confiabilidade.
- Trate erros de processamento antes de confirmar com `ack`.

## Proximos Passos Recomendados

- Extrair a conexao RabbitMQ para um modulo dedicado.
- Separar `publisher` e `consumer`.
- Criar `.env` para configuracoes locais.
- Implementar retry e dead letter queue.
- Adicionar testes de integracao com RabbitMQ.
