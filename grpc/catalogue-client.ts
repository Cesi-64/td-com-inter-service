import * as grpc from '@grpc/grpc-js';
import * as loader from '@grpc/proto-loader';

const OPTIONS = { keepCase: false, longs: Number, enums: String, defaults: true };
const def = loader.loadSync('proto/catalogue.proto', OPTIONS);
const proto = grpc.loadPackageDefinition(def) as any;
const Catalogue = proto.cocktail.catalogue.v1.Catalogue;
const client = new Catalogue('localhost:50051', grpc.credentials.createInsecure());

// Unaire, avec un délai de 500 ms
const get = (id: number) => new Promise<any>((ok, ko) =>
  client.getCocktail({ id }, { deadline: Date.now() + 500 },
    (err: grpc.ServiceError | null, c: any) => (err ? ko(err) : ok(c))));

console.log(await get(1));
try { await get(42); }
catch (e) {
  const err = e as grpc.ServiceError;
  console.log(`${grpc.status[err.code]} : ${err.details}`);   // NOT_FOUND : …
}

// Flux serveur : le flux est itérable avec for await
for await (const c of client.listerCocktails({ sansAlcool: true })) console.log('flux :', c.nom);
client.close();
