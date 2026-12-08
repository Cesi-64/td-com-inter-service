import { Observable, filter, map, toArray } from 'rxjs';

const API = 'http://localhost:3000';

// Lire une réponse NDJSON comme un Observable (unsubscribe = annuler la requête)
export function ndjson$<T>(url: string): Observable<T> {
  return new Observable<T>((obs) => {
    const ctrl = new AbortController();
    (async () => {
      const rep = await fetch(url, { signal: ctrl.signal,
                                     headers: { Accept: 'application/x-ndjson' } });
      if (!rep.ok || !rep.body) throw new Error(`HTTP ${rep.status}`);
      let reste = '';
      for await (const morceau of rep.body.pipeThrough(new TextDecoderStream())) {
        const lignes = (reste + morceau).split('\n');
        reste = lignes.pop()!;
        lignes.filter(Boolean).forEach((l) => obs.next(JSON.parse(l)));
      }
      obs.complete();
    })().catch((e) => obs.error(e));
    return () => ctrl.abort();
  });
}

type CocktailV1 = { id: number; nom: string; prix: number };
type CocktailV2 = { id: number; nom: string; alcool: boolean;
                   prix: { montant: number; devise: string } };

// v1 : un tableau, prix en euros, et un avertissement de dépréciation
const rep = await fetch(`${API}/v1/cocktails`);
console.log('Deprecation :', rep.headers.get('Deprecation'), ' Sunset :', rep.headers.get('Sunset'));
for (const c of (await rep.json()) as CocktailV1[]) {
  console.log(`v1  ${c.nom.padEnd(14)} ${c.prix} €`);
}

// v2 : un flux, prix en centimes ; on affiche au fil de l'eau
ndjson$<CocktailV2>(`${API}/v2/cocktails`).pipe(
  filter((c) => !c.alcool),
  map((c) => `v2  ${c.nom.padEnd(14)} ${(c.prix.montant / 100).toFixed(2)} ${c.prix.devise}`),
).subscribe({ next: console.log, complete: () => console.log('flux v2 terminé') });

// Variante : attendre toute la liste (perd l'intérêt du flux)
ndjson$<CocktailV2>(`${API}/v2/cocktails`).pipe(toArray())
  .subscribe((l) => console.log(`${l.length} cocktails reçus en v2`));
