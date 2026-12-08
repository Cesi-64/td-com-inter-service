import express from 'express';
import { cocktailsV1 } from './v1/cocktails.js';
import { commandesV1 } from './v1/commandes.js';
import { cocktailsV2 } from './v2/cocktails.js';
import { commandesV2 } from './v2/commandes.js';
import { introuvable, problemJson } from './erreurs.js';

const app = express();
app.use(express.json());

// v1 dépréciée : on prévient les clients (RFC 9745 et RFC 8594)
app.use('/v1', (_req, res, next) => {
  res.set({ Deprecation: '@1788220800', Sunset: 'Wed, 30 Jun 2027 23:59:59 GMT',
    Link: '</v2/cocktails>; rel="successor-version"' });
  next();
});
app.use('/v1/cocktails', cocktailsV1);
app.use('/v1/commandes', commandesV1);
app.use('/v2/cocktails', cocktailsV2);
app.use('/v2/commandes', commandesV2);

app.use((req, _res, next) => next(introuvable(`La route ${req.method} ${req.path}`)));
app.use(problemJson);                                      // toujours en dernier

if (process.argv.includes('--messages')) await import('./messages.js');   // jour 3
app.listen(3000, () => console.log('API Cocktail sur http://localhost:3000'));
