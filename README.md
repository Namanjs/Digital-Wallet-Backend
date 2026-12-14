# Digital Wallet API

The Express backend runs with MongoDB and Redis. The Compose setup initializes a single-node replica set for transactions. Node.js 22 is used for local tests and CI.

## Start locally

From a fresh checkout, use Docker Compose and OpenSSL to generate local signing secrets and start the development server.

```sh
cd Backend
umask 077
sed -e "s/^ACCESS_TOKEN_SECRET=.*/ACCESS_TOKEN_SECRET=$(openssl rand -hex 32)/" \
    -e "s/^REFRESH_TOKEN_SECRET=.*/REFRESH_TOKEN_SECRET=$(openssl rand -hex 32)/" .env.example > .env
docker compose up --build -d --wait
curl http://localhost:8000/api/v1/healthcheck
```

Open http://localhost:8000/api-docs for Swagger. Development uses nodemon. Use `docker compose stop` to stop the services. To run the image without development dependencies, use `docker compose -f docker-compose.yml up --build`. The local stack uses internal MongoDB and Redis addresses. Optional currency and upload integrations require CURRENCY_API_KEY and CLOUD_NAME, API_KEY, API_SECRET respectively.

## Integration tests

Run in Backend with ports 27017 and 6379 free. Each Jest suite uses an isolated database and rate-limit namespace.

```sh
npm ci
docker compose -p wallet-tests -f docker-compose.test.yml up -d --wait
npm test
docker compose -p wallet-tests -f docker-compose.test.yml down -v
```

## Upgrading an existing database

Fresh databases get a unique index on senderId and idempotencyKey automatically. If upgrading from the original global key index, back up the database and pause writes. From Backend with dependencies installed, set MONGODB_URI to the intended database and run `node scripts/migrate-transfer-index.js` once before resuming traffic. The script builds the compound index before dropping the old unique idempotencyKey_1 index. It leaves transfer records intact and can be rerun.

Deposits count as credits. Each sender must use a new numeric key for each deposit or transfer. Repeating a key for that sender returns 409. An insufficient balance returns 400 and leaves both balances unchanged.
