import * as grpc from '@grpc/grpc-js';
import * as loader from '@grpc/proto-loader';
import { fromEvent, takeUntil, groupBy, mergeMap, bufferTime, filter, map } from 'rxjs';

type Mesure = { instance: string; horodatage: number; cpu: number; latenceMs: number };
type Consigne = { type: 'ALERTE' | 'FREQUENCE'; message: string; periodeMs?: number };
const OPTIONS = { keepCase: false, longs: Number, enums: String, defaults: true };
const def = loader.loadSync('proto/telemetrie.proto', OPTIONS);
const proto = grpc.loadPackageDefinition(def) as any;

const server = new grpc.Server();
server.addService(proto.cocktail.telemetrie.v1.Telemetrie.service, {
  flux(call: grpc.ServerDuplexStream<Mesure, Consigne>) {
    // Le flux entrant devient un Observable…
    const mesures$ = fromEvent<Mesure>(call, 'data').pipe(takeUntil(fromEvent(call, 'end')));
    // …agrégé par instance sur des fenêtres de 5 s
    const abo = mesures$.pipe(
      groupBy((m) => m.instance),
      mergeMap((g) => g.pipe(bufferTime(5000), filter((l) => l.length > 0),
        map((l) => ({ instance: g.key, n: l.length,
                      cpu: l.reduce((s, m) => s + m.cpu, 0) / l.length })))),
    ).subscribe(({ instance, n, cpu }) => {
      console.log(`${instance} : ${n} mesures, cpu moyen ${cpu.toFixed(0)} %`);
      if (cpu > 80) call.write({ type: 'ALERTE', message: `cpu moyen ${cpu.toFixed(0)} % sur 5 s` });
      if (n > 10) call.write({ type: 'FREQUENCE', message: 'trop de mesures', periodeMs: 1000 });
    });
    call.on('end', () => call.end());                   // le client a fini : on ferme notre côté
    call.on('cancelled', () => abo.unsubscribe());
  },
});
server.bindAsync('0.0.0.0:50052', grpc.ServerCredentials.createInsecure(),
  () => console.log('Collecteur sur :50052'));
