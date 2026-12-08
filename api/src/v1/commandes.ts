import { Router } from 'express';
import { z } from 'zod';
import { cocktails, commandes, evenements$, nouvelId } from '../donnees.js';
import type { Commande, Statut } from '../donnees.js';
import { ErreurMetier, conflit, introuvable } from '../erreurs.js';
import { commandeHal } from '../hal.js';

const HAL = 'application/hal+json';
const Ligne = z.object({ cocktailId: z.number().int(), quantite: z.number().int().min(1).max(10) });
const Nouvelle = z.object({ clientId: z.string().default('anonyme'), lignes: z.array(Ligne).min(1) });
const ACTIONS = new Map<string, { de: Statut; vers: Statut }>([
  ['annulation', { de: 'EN_ATTENTE', vers: 'ANNULEE' }],
  ['preparation', { de: 'EN_ATTENTE', vers: 'EN_PREPARATION' }],
  ['fin', { de: 'EN_PREPARATION', vers: 'PRETE' }],
  ['service', { de: 'PRETE', vers: 'SERVIE' }],
]);
const etag = (c: Commande) => `"${c.version}"`;
const trouver = (id: string) => {
  const c = commandes.get(Number(id));
  if (!c) throw introuvable(`La commande ${id}`);
  return c;
};
const publier = (c: Commande) =>
  evenements$.next({ commandeId: c.id, statut: c.statut, seq: c.version });

export const commandesV1 = Router();

commandesV1.post('/', (req, res) => {
  const { clientId, lignes } = Nouvelle.parse(req.body);
  const centimes = lignes.reduce((total, l) => {
    const c = cocktails.get(l.cocktailId);
    if (!c) throw new ErreurMetier(422, 'cocktail-inconnu', 'Cocktail inconnu',
      `Le cocktail ${l.cocktailId} n'est pas à la carte`);
    return total + c.prixCentimes * l.quantite;
  }, 0);
  const cmd: Commande = { id: nouvelId(), clientId, statut: 'EN_ATTENTE', lignes,
    totalCentimes: centimes, version: 1 };
  commandes.set(cmd.id, cmd);
  publier(cmd);
  res.status(201).location(`/v1/commandes/${cmd.id}`).set('ETag', etag(cmd));
  res.type(HAL).json(commandeHal(cmd));
});

commandesV1.get('/:id', (req, res) => {
  const c = trouver(req.params.id);
  res.set('ETag', etag(c)).type(HAL).json(commandeHal(c));
});

commandesV1.post('/:id/:action', (req, res) => {
  const c = trouver(req.params.id);
  const a = ACTIONS.get(req.params.action);
  if (!a) throw introuvable(`L'action ${req.params.action}`);
  const attendu = req.get('If-Match');
  if (attendu && attendu !== etag(c)) throw new ErreurMetier(412, 'version-perimee',
    'Version périmée', 'La commande a changé depuis votre lecture : relisez-la');
  if (c.statut !== a.de) throw conflit(`Action impossible : la commande est ${c.statut}`);
  c.statut = a.vers;
  c.version++;
  publier(c);
  res.set('ETag', etag(c)).type(HAL).json(commandeHal(c));
});
