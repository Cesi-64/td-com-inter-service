// BONUS de l'atelier Messages 2 : réessai DIFFÉRÉ avec une file d'attente à TTL.
// npx tsx barman-differe.ts Léa   (à la place de barman.ts)
//
// barman.ts remet le message en file tout de suite (nack + requeue) : en cas de panne
// passagère, les essais s'enchaînent sans laisser au problème le temps de disparaître.
// Ici, un échec envoie le message dans « preparation.attente » : il y reste 10 s (TTL),
// puis RabbitMQ le renvoie automatiquement dans « preparation » (dead-letter vers la file d'origine).
//
//   preparation ──échec──▶ preparation.attente ──10 s──▶ preparation ──3e échec──▶ preparation.dlq
import { setTimeout as attendre } from 'node:timers/promises';
import { canal, topologie } from './commun.js';

const ESSAIS_MAX = 3;
const nom = process.argv[2] ?? 'barman';
const ch = await canal();
await topologie(ch);
await ch.assertQueue('preparation.attente', { durable: true, arguments: {
  'x-message-ttl': 10_000,                               // délai avant nouvel essai
  'x-dead-letter-exchange': '',                          // exchange par défaut…
  'x-dead-letter-routing-key': 'preparation' } });       // …qui route vers la file d'origine
await ch.prefetch(1);

await ch.consume('preparation', async (msg) => {
  if (!msg) return;
  let cmd: { id: number; lignes: unknown[] };
  try {
    cmd = JSON.parse(msg.content.toString());
    if (!Array.isArray(cmd.lignes)) throw new Error('lignes manquantes');
  } catch (e) {
    console.log(`${nom} : message invalide, direction la DLQ (${(e as Error).message})`);
    return ch.nack(msg, false, false);                   // erreur définitive : pas de nouvel essai
  }
  const essai = Number(msg.properties.headers?.['x-essai'] ?? 1);   // notre propre compteur
  console.log(`${nom} prépare la commande ${cmd.id} (essai ${essai})`);
  try {
    await attendre(1000 + Math.random() * 2000);
    if (Math.random() < 0.3) throw new Error('shaker renversé');   // erreur passagère simulée
    console.log(`${nom} : commande ${cmd.id} prête`);
    ch.ack(msg);
  } catch (e) {
    if (essai >= ESSAIS_MAX) {
      console.log(`${nom} : ${cmd.id} échoue ${essai} fois, direction la DLQ`);
      return ch.nack(msg, false, false);
    }
    console.log(`${nom} : échec sur ${cmd.id} (${(e as Error).message}), nouvel essai dans 10 s`);
    const { contentType, messageId, type } = msg.properties;
    ch.sendToQueue('preparation.attente', msg.content, { persistent: true, contentType, messageId, type,
      headers: { ...msg.properties.headers, 'x-essai': essai + 1 } });
    await ch.waitForConfirms();                          // copie bien reçue par le broker…
    ch.ack(msg);                                         // …avant de retirer l'original
  }
});
console.log(`${nom} attend des commandes (réessai différé de 10 s)…`);
