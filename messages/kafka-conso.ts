// npx tsx kafka-conso.ts facturation   (relancer avec un autre groupe : audit, stats…)
import { KafkaJS } from '@confluentinc/kafka-javascript';

const groupe = process.argv[2] ?? 'facturation';
const kafka = new KafkaJS.Kafka({ kafkaJS: { brokers: ['localhost:9092'] } });
const conso = kafka.consumer({ kafkaJS: { groupId: groupe, fromBeginning: true } });

await conso.connect();
await conso.subscribe({ topics: ['commandes'] });
await conso.run({
  eachMessage: async ({ partition, message }) => {
    const evt = JSON.parse(message.value!.toString());
    console.log(`[${groupe}] P${partition} offset ${message.offset} client ${message.key}`,
                `: ${evt.type} n° ${evt.commandeId}`);
  },                                  // offset validé automatiquement après traitement
});
process.on('SIGINT', async () => { await conso.disconnect(); process.exit(0); });
