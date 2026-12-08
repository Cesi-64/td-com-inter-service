// npx tsx agent.ts api-1   (lancer 3 agents)
import * as grpc from '@grpc/grpc-js';
import * as loader from '@grpc/proto-loader';
import { BehaviorSubject, Observable, interval, map, retry, switchMap, timer } from 'rxjs';

const instance = process.argv[2] ?? 'api-1';
const OPTIONS = { keepCase: false, longs: Number, enums: String, defaults: true };
const def = loader.loadSync('proto/telemetrie.proto', OPTIONS);
const proto = grpc.loadPackageDefinition(def) as any;
const Telemetrie = proto.cocktail.telemetrie.v1.Telemetrie;
const client = new Telemetrie('localhost:50052', grpc.credentials.createInsecure());

let cpu = 40;
const mesure = () => {
  cpu = Math.max(0, Math.min(100, cpu + (Math.random() - 0.4) * 15));   // dérive vers le haut
  return { instance, horodatage: Date.now(), cpu, latenceMs: 20 + cpu / 2 };
};
const periode$ = new BehaviorSubject(200);               // modifiable à chaud par le collecteur

// Une connexion = un Observable de consignes ; la désinscription ferme le flux
const connexion$ = new Observable<any>((obs) => {
  const call = client.flux();
  call.on('data', (c: any) => obs.next(c));
  call.on('error', (e: Error) => obs.error(e));
  call.on('end', () => obs.complete());
  const envoi = periode$.pipe(switchMap((p) => interval(p)), map(mesure))
    .subscribe((m) => call.write(m));
  return () => { envoi.unsubscribe(); call.end(); };
});

connexion$.pipe(
  retry({ delay: (_e, n) => {
    console.log(`collecteur injoignable, essai ${n}`);
    return timer(Math.min(1000 * 2 ** n, 30_000));        // délai croissant, plafonné
  } }),
).subscribe((c) => {
  console.log(`consigne ${c.type} : ${c.message}`);
  if (c.type === 'FREQUENCE') periode$.next(c.periodeMs);   // back-pressure applicative
});
