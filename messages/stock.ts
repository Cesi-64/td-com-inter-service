// Service Stock : répond aux demandes VerifierStock (côté serveur du request-reply)
import { canal, json } from './commun.js';

const STOCK: Record<number, number> = { 1: 12, 2: 30, 3: 0, 4: 8 };
const ch = await canal();
await ch.assertQueue('stock.verifier', { durable: true });
await ch.prefetch(10);

await ch.consume('stock.verifier', (msg) => {
  if (!msg) return;
  const { cocktailId, quantite } = JSON.parse(msg.content.toString());
  const reste = STOCK[cocktailId] ?? 0;
  ch.sendToQueue(msg.properties.replyTo, json({ cocktailId, disponible: reste >= quantite, reste }),
    { correlationId: msg.properties.correlationId, contentType: 'application/json' });
  ch.ack(msg);
});
console.log('Stock prêt sur la file stock.verifier');
