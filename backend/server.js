'use strict';
const mongoose = require('mongoose');
const app = require('./app');
const { env, assertRequiredEnv } = require('./config/env');
const { connectDB } = require('./config/db');

async function start() {
  assertRequiredEnv();
  await connectDB();
  const server = app.listen(env.port, () => {
    console.log(`[server] FinSight API listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });

  // Hosting platforms send SIGTERM on every deploy/restart. Stop taking new requests, let
  // in-flight ones finish, close the database, then exit. The timer is a safety net.
  const shutdown = (signal) => {
    console.log(`[server] ${signal} received, shutting down`);
    const force = setTimeout(() => process.exit(1), 10000);
    force.unref();
    server.close(async () => {
      await mongoose.connection.close().catch(() => {});
      process.exit(0);
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

// A promise rejected with nobody handling it would otherwise be silent (or crash older Node).
process.on('unhandledRejection', (reason) => {
  console.error('[server] Unhandled promise rejection:', reason);
});

start().catch((err) => {
  console.error('[server] Failed to start:', err.message);
  process.exit(1);
});
