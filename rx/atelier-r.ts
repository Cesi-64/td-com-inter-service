import { interval, map, filter, bufferTime, mergeMap, concatMap } from 'rxjs';
import { timer, of, retry, catchError, takeUntil } from 'rxjs';

type Cmd = { id: number; cocktail: string; alcool: boolean };
const CARTE = [{ cocktail: 'Mojito', alcool: true }, { cocktail: 'Virgin Mojito', alcool: false },
               { cocktail: 'Spritz', alcool: true }];

// 1. Un flux de commandes simulé : une toutes les 300 ms
const commandes$ = interval(300).pipe(map((i): Cmd => ({ id: i, ...CARTE[i % CARTE.length] })));
const fin$ = timer(20_000);                               // 5. arrêt propre au bout de 20 s

// 2. Commandes sans alcool, comptées par fenêtre de 5 s
commandes$.pipe(filter((c) => !c.alcool), bufferTime(5000), map((l) => l.length), takeUntil(fin$))
  .subscribe((n) => console.log(`[stats] ${n} sans alcool sur les 5 dernières secondes`));

// 3. Un appel lent (1 s) qui échoue parfois ; 4. on réessaie, puis on abandonne proprement
const preparer = (c: Cmd) => timer(1000).pipe(
  map(() => {
    if (Math.random() < 0.2) throw new Error(`shaker renversé (n° ${c.id})`);
    return `${c.cocktail} n° ${c.id} prêt`;
  }),
  retry({ count: 3, delay: 500 }),
  catchError((e) => of(`abandon : ${e.message}`)),
);

const mode = process.argv[2] ?? 'merge2';
const t0 = Date.now();
commandes$.pipe(
  mode === 'merge' ? mergeMap(preparer)
    : mode === 'concat' ? concatMap(preparer)
    : mergeMap(preparer, 2),                              // au plus 2 en parallèle
  takeUntil(fin$),
).subscribe({
  next: (r) => console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s  ${r}`),
  complete: () => console.log('fin du service'),
});
