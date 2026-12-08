// Jour 3 : l'API publie ses événements (npm run dev:messages)
import { randomUUID } from 'node:crypto';
import { KafkaJS } from '@confluentinc/kafka-javascript';
import { commandes, evenements$ } from './donnees.js';
import { canal, json, topologie } from './commun.js';   // copie de messages/commun.ts

const ch = await canal();
await topologie(ch);
const kafka = new KafkaJS.Kafka({ kafkaJS: { brokers: ['localhost:9092'] } });
const producteur = kafka.producer({ kafkaJS: { idempotent: true } });
await producteur.connect();

const CLES: Record<string, string> = { EN_ATTENTE: 'commande.creee', ANNULEE: 'commande.annulee' };
const opts = (id: string, type: string) =>
  ({ persistent: true, contentType: 'application/json', messageId: id, type });

evenements$.subscribe(async (e) => {
  const cmd = commandes.get(e.commandeId)!;
  const cle = CLES[e.statut] ?? 'commande.statut';
  const evt = { id: randomUUID(), type: cle, commandeId: cmd.id, clientId: cmd.clientId,
    total: cmd.totalCentimes / 100, statut: e.statut, date: new Date().toISOString() };

  // une COMMANDE pour la préparation : file point à point
  if (e.statut === 'EN_ATTENTE') {
    ch.sendToQueue('preparation', json(cmd), opts(randomUUID(), 'PreparerCommande'));
  }
  // un ÉVÉNEMENT pour qui veut : exchange topic
  ch.publish('cocktail', cle, json(evt), opts(evt.id, cle));
  await ch.waitForConfirms();

  // le même événement dans le journal Kafka, clé = client (ordre par client)
  await producteur.send({ topic: 'commandes',
    messages: [{ key: cmd.clientId, value: JSON.stringify(evt), headers: { 'ce-type': cle } }] });
});
console.log('Publication RabbitMQ et Kafka active');
