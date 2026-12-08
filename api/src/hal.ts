import type { Commande, Statut } from './donnees.js';

type Lien = { href: string; method?: string };

// Les actions possibles dépendent de l'état : c'est le cœur de HATEOAS
const TRANSITIONS: Partial<Record<Statut, [rel: string, action: string][]>> = {
  EN_ATTENTE: [['annuler', 'annulation'], ['preparer', 'preparation']],
  EN_PREPARATION: [['terminer', 'fin']],
  PRETE: [['servir', 'service']],
};

export function commandeHal(c: Commande) {
  const self = `/v1/commandes/${c.id}`;
  const _links: Record<string, Lien> = {
    self: { href: self },
    evenements: { href: `/v2/commandes/${c.id}/evenements` },
  };
  for (const [rel, action] of TRANSITIONS[c.statut] ?? []) {
    _links[rel] = { href: `${self}/${action}`, method: 'POST' };
  }
  const { version, totalCentimes, ...corps } = c;   // la version passe par l'en-tête ETag
  return { ...corps, total: totalCentimes / 100, _links };   // v1 : euros
}
