import { once } from 'node:events';
import type { Response } from 'express';
import { concatMap, type Observable } from 'rxjs';

// Écrire un flux dans la réponse, en respectant la back-pressure du client.
// RxJS pousse : on ne pousse donc que des clés, et chaque élément n'est LU qu'après
// l'écriture du précédent. La lecture suit ainsi le rythme du client (modèle tiré).
export function versNdjson<K, T>(cles$: Observable<K>, lire: (cle: K) => Promise<T>, res: Response) {
  res.status(200).type('application/x-ndjson');
  const abo = cles$.pipe(
    concatMap(async (cle) => {                           // un élément à la fois
      const item = await lire(cle);                      // lu à la demande, pas avant
      if (!res.write(JSON.stringify(item) + '\n')) {
        await once(res, 'drain');                         // tampon plein : on attend
      }
    }),
  ).subscribe({ complete: () => res.end(), error: (e) => res.destroy(e) });
  res.on('close', () => abo.unsubscribe());             // client parti : on arrête la source
}
