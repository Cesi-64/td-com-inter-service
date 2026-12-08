import { Subject } from 'rxjs';

export type Statut = 'EN_ATTENTE' | 'EN_PREPARATION' | 'PRETE' | 'SERVIE' | 'ANNULEE';
export interface Cocktail {
  id: number; nom: string; alcool: boolean; prixCentimes: number; ingredients: string[];
}
export interface Ligne { cocktailId: number; quantite: number }
export interface Commande {
  id: number; clientId: string; statut: Statut; lignes: Ligne[]; totalCentimes: number; version: number;
}
export interface EvtCommande { commandeId: number; statut: Statut; seq: number }

const c = (id: number, nom: string, alcool: boolean, prixCentimes: number, ...ingredients: string[]) =>
  [id, { id, nom, alcool, prixCentimes, ingredients }] as [number, Cocktail];

export const cocktails = new Map<number, Cocktail>([
  c(1, 'Mojito', true, 850, 'rhum', 'menthe', 'citron vert'),
  c(2, 'Virgin Mojito', false, 600, 'menthe', 'citron vert'),
  c(3, 'Spritz', true, 900, 'apérol', 'prosecco', 'eau gazeuse'),
  c(4, 'Citronnade', false, 450, 'citron', 'sucre de canne'),
]);
export const commandes = new Map<number, Commande>();

let compteur = 100;
export const nouvelId = () => ++compteur;

// Chaque changement d'état passe par ce flux : SSE, RabbitMQ et Kafka s'y abonnent
export const evenements$ = new Subject<EvtCommande>();
