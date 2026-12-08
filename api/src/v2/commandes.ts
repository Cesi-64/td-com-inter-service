import { Router } from 'express';
import { filter, takeWhile } from 'rxjs';
import { commandes, evenements$ } from '../donnees.js';
import { introuvable } from '../erreurs.js';

const FINAL = ['SERVIE', 'ANNULEE'];
export const commandesV2 = Router();

// Server-Sent Events : le navigateur suit la commande en direct
commandesV2.get('/:id/evenements', (req, res) => {
  const id = Number(req.params.id);
  const c = commandes.get(id);
  if (!c) throw introuvable(`La commande ${id}`);
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
  res.flushHeaders();
  const envoyer = (e: { statut: string; seq: number }) => res.write(
    `event: statut\nid: ${e.seq}\ndata: ${JSON.stringify({ commandeId: id, ...e })}\n\n`);
  envoyer({ statut: c.statut, seq: c.version });       // état courant à la connexion
  if (FINAL.includes(c.statut)) return res.end();       // déjà terminée : rien ne viendra
  const abo = evenements$.pipe(
    filter((e) => e.commandeId === id),
    takeWhile((e) => !FINAL.includes(e.statut), true),  // s'arrête après l'état final
  ).subscribe({ next: envoyer, complete: () => res.end() });
  req.on('close', () => abo.unsubscribe());
});
