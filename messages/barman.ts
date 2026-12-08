// npx tsx barman.ts Léa   (lancer 2 ou 3 barmen dans des terminaux différents)
import { setTimeout as attendre } from 'node:timers/promises';
import { canal, topologie } from './commun.js';

const nom = process.argv[2] ?? 'barman';
const ch = await canal();
await topologie(ch);
await ch.prefetch(1);                                   // un cocktail à la fois : back-pressure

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
  const essai = Number(msg.properties.headers?.['x-delivery-count'] ?? 0) + 1;
  console.log(`${nom} prépare la commande ${cmd.id} (essai ${essai})`);
  try {
    await attendre(1000 + Math.random() * 2000);
    if (Math.random() < 0.15) throw new Error('shaker renversé');   // erreur passagère simulée
    console.log(`${nom} : commande ${cmd.id} prête`);
    ch.ack(msg);
  } catch (e) {
    console.log(`${nom} : échec sur ${cmd.id} (${(e as Error).message}), remise en file`);
    ch.nack(msg, false, true);                           // compté par x-delivery-limit
  }
});
console.log(`${nom} attend des commandes…`);
