import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

export class ErreurMetier extends Error {
  status: number; type: string; titre: string;
  constructor(status: number, type: string, titre: string, detail: string) {
    super(detail); this.status = status; this.type = type; this.titre = titre;
  }
}
export const introuvable = (quoi: string) =>
  new ErreurMetier(404, 'introuvable', 'Ressource introuvable', `${quoi} n'existe pas`);
export const conflit = (detail: string) =>
  new ErreurMetier(409, 'transition-interdite', 'Transition interdite', detail);

const BASE = 'https://api.cocktail.fr/problemes/';

// Le seul endroit où une erreur devient une réponse HTTP (RFC 9457)
export const problemJson: ErrorRequestHandler = (err, req, res, _next) => {
  const pb = (status: number, corps: object) => res.status(status)
    .type('application/problem+json').json({ status, instance: req.originalUrl, ...corps });

  if (err instanceof ZodError) return pb(422, {
    type: BASE + 'donnees-invalides', title: 'Données invalides',
    erreurs: err.issues.map((i) => ({ champ: i.path.join('.'), message: i.message })) });
  if (err instanceof ErreurMetier) return pb(err.status, {
    type: BASE + err.type, title: err.titre, detail: err.message });
  if (err.type === 'entity.parse.failed') return pb(400, {
    type: BASE + 'json-invalide', title: 'JSON mal formé' });
  if (err.type === 'entity.too.large') return pb(413, {
    type: BASE + 'corps-trop-gros', title: 'Corps trop volumineux', detail: 'Limite : 100 Ko' });

  console.error(err);                       // le détail reste dans les logs
  return pb(500, { type: 'about:blank', title: 'Erreur interne' });
};
