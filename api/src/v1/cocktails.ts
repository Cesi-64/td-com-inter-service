import { Router } from 'express';
import { z } from 'zod';
import { cocktails, nouvelId, type Cocktail } from '../donnees.js';
import { introuvable } from '../erreurs.js';

const Entree = z.object({
  nom: z.string().min(2).max(50), alcool: z.boolean(), prix: z.number().positive(),
  ingredients: z.array(z.string()).default([]) });
const Filtre = z.object({
  alcool: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  taille: z.coerce.number().int().min(1).max(50).default(10) });

// v1 : prix en euros. Le domaine stocke des centimes : on convertit à la frontière.
const versV1 = (c: Cocktail) => ({ id: c.id, nom: c.nom, alcool: c.alcool,
  prix: c.prixCentimes / 100, ingredients: c.ingredients });
const depuisV1 = (id: number, e: z.infer<typeof Entree>): Cocktail => ({ id, nom: e.nom,
  alcool: e.alcool, prixCentimes: Math.round(e.prix * 100), ingredients: e.ingredients });
const trouver = (id: string) => {
  const c = cocktails.get(Number(id));
  if (!c) throw introuvable(`Le cocktail ${id}`);
  return c;
};

export const cocktailsV1 = Router();

cocktailsV1.get('/', (req, res) => {
  const f = Filtre.parse(req.query);
  const liste = [...cocktails.values()].filter((c) => !f.alcool || String(c.alcool) === f.alcool);
  const debut = (f.page - 1) * f.taille;
  if (debut + f.taille < liste.length) {
    res.links({ next: `/v1/cocktails?page=${f.page + 1}&taille=${f.taille}` });
  }
  res.set('X-Total-Count', String(liste.length));
  res.json(liste.slice(debut, debut + f.taille).map(versV1));
});

cocktailsV1.get('/:id', (req, res) => { res.json(versV1(trouver(req.params.id))); });

cocktailsV1.post('/', (req, res) => {
  const entree = Entree.parse(req.body);                // valider avant de prendre un id
  const c = depuisV1(nouvelId(), entree);
  cocktails.set(c.id, c);
  res.status(201).location(`/v1/cocktails/${c.id}`).json(versV1(c));
});

cocktailsV1.put('/:id', (req, res) => {
  const c = depuisV1(trouver(req.params.id).id, Entree.parse(req.body));
  cocktails.set(c.id, c);
  res.json(versV1(c));
});

cocktailsV1.delete('/:id', (req, res) => {
  cocktails.delete(trouver(req.params.id).id);
  res.status(204).end();
});
