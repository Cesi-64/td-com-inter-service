// Atelier Messages 1, étape 5 : le rush. npm run rush -- 50
// Crée N commandes d'un coup via l'API (lancée avec npm run dev:messages) ;
// chaque commande part dans la file « preparation » : observez sa profondeur
// dans l'interface RabbitMQ (http://localhost:15672), puis ajoutez un barman.
const API = process.env.API ?? 'http://localhost:3000';
const n = Number(process.argv[2] ?? 50);
const hasard = (max: number) => 1 + Math.floor(Math.random() * max);

const commande = (i: number) => ({
  clientId: `client-${(i % 8) + 1}`,            // 8 clients : la clé de partition Kafka
  lignes: [{ cocktailId: hasard(4), quantite: hasard(3) }],
});

const t0 = Date.now();
const reponses = await Promise.all(Array.from({ length: n }, (_, i) =>
  fetch(`${API}/v1/commandes`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
                                 body: JSON.stringify(commande(i)) })));
const ok = reponses.filter((r) => r.status === 201).length;
console.log(`${ok}/${n} commandes créées en ${Date.now() - t0} ms`);
if (ok < n) console.log('Codes reçus :', [...new Set(reponses.map((r) => r.status))].join(', '));
