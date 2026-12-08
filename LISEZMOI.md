# INFAL73 : code des ateliers (corrigé)

Chaque dossier est un projet Node.js indépendant (Node 24 ou 26, TypeScript lancé par tsx).
Dans chaque dossier : `npm install`, puis les scripts ci-dessous.

| Dossier | Ateliers | Lancer |
|---|---|---|
| `api/` | REST 1 à 4, puis Messages 1 et 3 (publication) | `npm run dev` (port 3000) |
| `rx/` | Atelier R (RxJS) | `npm run merge`, `npm run concat`, `npm run merge2` |
| `grpc/` | gRPC 1 (catalogue) et gRPC 2 (télémétrie) | `npm run catalogue` puis `npm run client` ; `npm run collecteur` puis `npm run agent -- api-1` |
| `chat/` | WebSocket (chat du bar) | `npm run serveur` (8081) puis `npm run page` (8000) |
| `messages/` | Messages 1, 2 et 3 (RabbitMQ, Kafka) | `docker compose up -d`, puis les scripts ci-dessous |

## REST (jours 1 et 2)

    cd api && npm run dev                     # API v1 et v2, SSE
    npm run test:postman                      # collection Postman du corrigé (newman)
    npm run client                            # client réactif v1 / v2
    npm run remplir -- 100                    # ajoute 100 cocktails (flux v2 plus long)
    npm run remplir -- 400 80                 # 400 cocktails de 80 Ko : voir la back-pressure avec
    curl -N --limit-rate 10k -o sortie.ndjson http://localhost:3000/v2/cocktails

La collection `api/postman/INFAL73-REST.postman_collection.json` s'importe dans Postman
(ou Bruno) : 24 requêtes avec leurs tests, à exécuter dans l'ordre (Run collection).
Pour l'extension Postman de VS Code, importer plutôt
`api/postman/INFAL73-REST.vscode.postman_collection.json` (mêmes requêtes, sans dossiers).

## Messages (jour 3)

    cd messages && docker compose up -d && npm install
    docker compose exec kafka /opt/kafka/bin/kafka-topics.sh --bootstrap-server localhost:9092 --create --topic commandes --partitions 3
    cd ../api && npm run dev:messages         # l'API publie dans RabbitMQ et Kafka

    npm run barman -- Léa                     # dans messages/, 2 ou 3 terminaux
    npm run stock / npm run demandeur         # request-reply
    npm run abonne -- facturation 'commande.*'
    npm run abonne -- stats '#'
    npm run abonne -- fidelite commande.creee
    npm run kafka -- facturation / npm run kafka -- audit

    cd ../api && npm run rush -- 50           # Messages 1, étape 5 : le rush de 50 commandes

## Bonus

    # Messages 2, étape 5 : réessai différé (file d'attente à TTL de 10 s)
    cd messages && npm run barman:differe -- Léa

    # WebSocket : deux instances du chat reliées par Redis
    cd chat && docker compose up -d
    npm run serveur:redis -- 8081             # terminal 1
    npm run serveur:redis -- 8082             # terminal 2
    npm run page                              # http://localhost:8000/?port=8081 et ?port=8082

## Ports

API 3000 · gRPC 50051 et 50052 · chat 8081 (et 8082 en bonus) · page 8000 · RabbitMQ 5672 et 15672
· Kafka 9092 · kafka-ui 8088 · Redis 6379

`api/src/commun.ts` est une copie de `messages/commun.ts` : modifier les deux ensemble.
