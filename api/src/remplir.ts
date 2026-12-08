// Ateliers REST 3 et 4 : remplir la carte pour observer le flux v2.
//   npm run remplir -- 100        100 cocktails ordinaires (couper le flux en cours de route)
//   npm run remplir -- 200 80     200 cocktails d'environ 80 Ko (voir la back-pressure)
// Les tampons TCP du système absorbent plusieurs Mo : avec de petits cocktails, un client
// lent ne les remplit jamais, et la back-pressure ne se voit pas.
const API = process.env.API ?? 'http://localhost:3000';
const n = Number(process.argv[2] ?? 100);
const ko = Number(process.argv[3] ?? 0);
const ingredients = Array.from({ length: Math.round(ko * 1024 / 20) }, (_, i) => `glaçon n° ${i}`);

let ok = 0;
for (let i = 1; i <= n; i++) {
  const rep = await fetch(`${API}/v1/cocktails`, { method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nom: `Cocktail ${i}`, alcool: false, prix: 5, ingredients }) });
  if (rep.status !== 201) { console.log(`Échec au cocktail ${i} :`, rep.status, await rep.text()); break; }
  ok++;
}
console.log(`${ok} cocktails ajoutés${ko ? ` (environ ${ko} Ko chacun)` : ''}`);
