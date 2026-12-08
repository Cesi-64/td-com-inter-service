// Côté client du request-reply : une Promise par demande, retrouvée grâce au correlation-id
import { randomUUID } from 'node:crypto';
import type { Channel } from 'amqplib';
import { canalSimple, json } from './commun.js';

export async function creerDemandeur(ch: Channel) {
  const enAttente = new Map<string, (reponse: unknown) => void>();
  await ch.consume('amq.rabbitmq.reply-to', (msg) => {   // direct reply-to : pas de file à créer
    if (!msg) return;
    enAttente.get(msg.properties.correlationId)?.(JSON.parse(msg.content.toString()));
    enAttente.delete(msg.properties.correlationId);
  }, { noAck: true });

  return function demander<T>(file: string, corps: unknown, delaiMs = 2000): Promise<T> {
    const id = randomUUID();
    return new Promise<T>((resoudre, rejeter) => {
      const minuterie = setTimeout(() => {
        enAttente.delete(id);
        rejeter(new Error(`Pas de réponse de ${file} en ${delaiMs} ms`));
      }, delaiMs);
      enAttente.set(id, (r) => { clearTimeout(minuterie); resoudre(r as T); });
      ch.sendToQueue(file, json(corps), { correlationId: id, replyTo: 'amq.rabbitmq.reply-to' });
    });
  };
}

// Démonstration : npx tsx demandeur.ts
if (process.argv[1]?.endsWith('demandeur.ts')) {
  const demander = await creerDemandeur(await canalSimple());
  for (const id of [1, 3, 9]) {
    try { console.log(await demander('stock.verifier', { cocktailId: id, quantite: 2 })); }
    catch (e) { console.error((e as Error).message); }
  }
  process.exit(0);
}
