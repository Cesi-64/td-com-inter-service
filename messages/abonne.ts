// Abonné RabbitMQ générique : npx tsx abonne.ts facturation 'commande.*'
import { canal, topologie } from './commun.js';

const [nom = 'stats', motif = '#'] = process.argv.slice(2);
const ch = await canal();
await topologie(ch);                                     // déclare l'exchange topic « cocktail »
const { queue } = await ch.assertQueue(`cocktail.${nom}`,
  { durable: true, arguments: { 'x-queue-type': 'quorum' } });
await ch.bindQueue(queue, 'cocktail', motif);            // une file PAR abonné : chacun sa copie

await ch.consume(queue, (msg) => {
  if (!msg) return;
  const evt = JSON.parse(msg.content.toString());
  console.log(`[${nom}] ${msg.fields.routingKey} commande ${evt.commandeId} (${evt.total} €)`);
  ch.ack(msg);
});
console.log(`${nom} abonné à « ${motif} »`);
