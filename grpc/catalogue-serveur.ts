import * as grpc from '@grpc/grpc-js';
import * as loader from '@grpc/proto-loader';
import { ReflectionService } from '@grpc/reflection';

const OPTIONS = { keepCase: false, longs: Number, enums: String, defaults: true };
const def = loader.loadSync('proto/catalogue.proto', OPTIONS);
const proto = grpc.loadPackageDefinition(def) as any;

const CARTE = [                                          // mêmes données que api/src/donnees.ts
  { id: 1, nom: 'Mojito', alcool: true, prixCentimes: 850, ingredients: ['rhum', 'menthe', 'citron vert'] },
  { id: 2, nom: 'Virgin Mojito', alcool: false, prixCentimes: 600, ingredients: ['menthe', 'citron vert'] },
  { id: 3, nom: 'Spritz', alcool: true, prixCentimes: 900, ingredients: ['apérol', 'prosecco', 'eau gazeuse'] },
  { id: 4, nom: 'Citronnade', alcool: false, prixCentimes: 450, ingredients: ['citron', 'sucre de canne'] },
];

const server = new grpc.Server();
server.addService(proto.cocktail.catalogue.v1.Catalogue.service, {
  getCocktail(call: grpc.ServerUnaryCall<any, any>, cb: grpc.sendUnaryData<any>) {
    const c = CARTE.find((x) => x.id === call.request.id);
    if (!c) return cb({ code: grpc.status.NOT_FOUND,
                        details: `Le cocktail ${call.request.id} n'existe pas` });
    cb(null, c);
  },
  listerCocktails(call: grpc.ServerWritableStream<any, any>) {
    for (const c of CARTE) if (!call.request.sansAlcool || !c.alcool) call.write(c);
    call.end();
  },
});
new ReflectionService(def).addToServer(server);          // pour grpcurl et Postman
server.bindAsync('0.0.0.0:50051', grpc.ServerCredentials.createInsecure(), (err, port) => {
  if (err) throw err;
  console.log(`Catalogue gRPC sur le port ${port}`);
});
