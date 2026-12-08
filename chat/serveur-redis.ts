// BONUS de l'atelier WebSocket : plusieurs instances du chat derrière Redis.
// Lancer Redis (docker compose up -d), puis deux instances :
//   npm run serveur:redis -- 8081        npm run serveur:redis -- 8082
// et ouvrir http://localhost:8000/?port=8081 et http://localhost:8000/?port=8082
// Différence avec serveur.ts : chaque instance PUBLIE ses messages dans Redis et ne diffuse
// à ses clients que ce qu'elle REÇOIT de Redis (y compris ses propres messages).
import { WebSocketServer, WebSocket } from 'ws';
import { Subject, filter, groupBy, mergeMap, throttleTime, merge } from 'rxjs';
import { createClient } from 'redis';
import { z } from 'zod';

const Salon = z.string().min(1).max(30);
const Entrant = z.discriminatedUnion('type', [
  z.object({ type: z.literal('rejoindre'), salon: Salon }),
  z.object({ type: z.literal('message'), salon: Salon, texte: z.string().min(1).max(500) }),
  z.object({ type: z.literal('frappe'), salon: Salon }),
]);
type Sortant = { type: 'message' | 'frappe' | 'info'; salon: string; de: string;
                 texte?: string; date: string };
type Client = { ws: WebSocket; pseudo: string; salons: Set<string>; vivant: boolean };

const ORIGINES = ['http://localhost:8000'];
const PORT = Number(process.argv[2] ?? process.env.PORT ?? 8081);
const wss = new WebSocketServer({ port: PORT, path: '/chat', maxPayload: 16 * 1024,
  verifyClient: ({ origin }: { origin: string }) => ORIGINES.includes(origin) });   // anti-CSWSH
const entrants$ = new Subject<Sortant>();
const clients = new Set<Client>();

wss.on('connection', (ws, req) => {
  const params = new URL(req.url!, 'http://local').searchParams;
  const pseudo = params.get('pseudo')?.slice(0, 20) || 'anonyme';
  const c: Client = { ws, pseudo, salons: new Set(), vivant: true };
  clients.add(c);
  ws.on('pong', () => { c.vivant = true; });
  ws.on('close', () => clients.delete(c));
  ws.on('message', (brut) => {
    let donnees: unknown = null;
    try { donnees = JSON.parse(brut.toString()); } catch { /* JSON invalide : rejeté juste après */ }
    const r = Entrant.safeParse(donnees);
    if (!r.success) return ws.send(JSON.stringify({ type: 'erreur', texte: 'message invalide' }));
    const m = r.data, date = new Date().toISOString();
    if (m.type === 'rejoindre') {
      c.salons.add(m.salon);
      entrants$.next({ type: 'info', salon: m.salon, de: pseudo, texte: `${pseudo} arrive`, date });
      return;
    }
    if (!c.salons.has(m.salon)) return;
    const texte = m.type === 'message' ? m.texte : undefined;
    entrants$.next({ type: m.type, salon: m.salon, de: pseudo, texte, date });
  });
});

// « X écrit… » : au plus une notification toutes les 2 s par personne et par salon
const frappes$ = entrants$.pipe(filter((e) => e.type === 'frappe'),
  groupBy((e) => `${e.salon}/${e.de}`), mergeMap((g) => g.pipe(throttleTime(2000))));
const sortants$ = merge(entrants$.pipe(filter((e) => e.type !== 'frappe')), frappes$);

// Relais Redis : on publie ce qui vient de NOS clients, on diffuse ce qui vient de Redis
const pub = createClient({ url: process.env.REDIS_URL ?? 'redis://localhost:6379' });
const sub = pub.duplicate();
await Promise.all([pub.connect(), sub.connect()]);
sortants$.subscribe((e) => pub.publish('chat', JSON.stringify(e)));

const diffusion$ = new Subject<Sortant>();
await sub.subscribe('chat', (brut) => diffusion$.next(JSON.parse(brut)));
diffusion$.subscribe((e) => {
  const json = JSON.stringify(e);
  for (const c of clients) {
    if (!c.salons.has(e.salon) || c.ws.readyState !== WebSocket.OPEN) continue;
    if (c.ws.bufferedAmount > 1_000_000) continue;       // client trop lent : on saute (back-pressure)
    c.ws.send(json);
  }
});

// Battements de cœur : un client qui ne répond pas au ping en 30 s est déconnecté
setInterval(() => {
  for (const c of clients) {
    if (!c.vivant) { c.ws.terminate(); clients.delete(c); continue; }
    c.vivant = false; c.ws.ping();
  }
}, 30_000);
console.log(`Instance ${PORT} : ws://localhost:${PORT}/chat, relais Redis actif`);
