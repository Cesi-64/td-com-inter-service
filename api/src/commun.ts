// COPIE IDENTIQUE de messages/commun.ts : chaque dossier reste un projet autonome.
// Toute modification de la topologie doit être reportée dans les deux fichiers.
import amqp, { type Channel } from 'amqplib';

const URL_AMQP = process.env.AMQP_URL ?? 'amqp://cocktail:cocktail@localhost';

export async function canal() {                         // canal avec confirmations éditeur
  const cnx = await amqp.connect(URL_AMQP);
  return cnx.createConfirmChannel();
}
export async function canalSimple() {                   // pour le request-reply (direct reply-to)
  const cnx = await amqp.connect(URL_AMQP);
  return cnx.createChannel();
}
export const json = (o: unknown) => Buffer.from(JSON.stringify(o));

// Déclarations idempotentes : chaque programme peut les rejouer au démarrage
export async function topologie(ch: Channel) {
  await ch.assertExchange('dlx', 'direct', { durable: true });
  await ch.assertQueue('preparation.dlq', { durable: true, arguments: { 'x-queue-type': 'quorum' } });
  await ch.bindQueue('preparation.dlq', 'dlx', 'preparation');
  await ch.assertQueue('preparation', { durable: true, arguments: {
    'x-queue-type': 'quorum',
    'x-dead-letter-exchange': 'dlx', 'x-dead-letter-routing-key': 'preparation',
    'x-delivery-limit': 3 } });                         // au-delà de 3 remises : DLQ
  await ch.assertExchange('cocktail', 'topic', { durable: true });
}
