require('dotenv').config();

const app = require('./app');
const { connectMongo, client } = require('./config/mongo');
const { env } = require('./config/env');

async function start() {
  if (!env.jwtSecret || env.jwtSecret.length < 32) {
    throw new Error('Set JWT_SECRET to a random value of at least 32 characters in functions/.env.');
  }
  await connectMongo();
  const server = app.listen(env.port, () => {
    process.stdout.write(`DocuCore API listening on port ${env.port}\n`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await client.close();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((error) => {
  process.stderr.write(`API startup failed: ${error.message}\n`);
  process.exitCode = 1;
});
