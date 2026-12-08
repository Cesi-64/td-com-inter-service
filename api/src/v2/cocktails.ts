import { setTimeout as attendre } from 'node:timers/promises';
import { Router } from 'express';
import { from } from 'rxjs';
import { cocktails, type Cocktail } from '../donnees.js';
import { introuvable } from '../erreurs.js';
import { versNdjson } from '../rx-http.js';

// v2 : prix en centimes avec devise, liens hypermédia
const versV2 = (c: Cocktail) => ({ id: c.id, nom: c.nom, alcool: c.alcool,
  prix: { montant: c.prixCentimes, devise: 'EUR' }, ingredients: c.ingredients,
  _links: { self: { href: `/v2/cocktails/${c.id}` } } });

export const cocktailsV2 = Router();

// Liste en flux NDJSON : on simule une source lente (curseur de base, service distant…)
cocktailsV2.get('/', (req, res) => {
  const lire = async (id: number) => {                  // appelée à la demande, une à la fois
    await attendre(200);
    console.log(`source : lit le cocktail ${id}`);      // voir la back-pressure
    return versV2(cocktails.get(id)!);
  };
  versNdjson(from([...cocktails.keys()]), lire, res);
});

cocktailsV2.get('/:id', (req, res) => {
  const c = cocktails.get(Number(req.params.id));
  if (!c) throw introuvable(`Le cocktail ${req.params.id}`);
  res.type('application/hal+json').json(versV2(c));
});
