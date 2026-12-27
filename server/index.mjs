import { createApp } from './app.mjs';

const port = Number(process.env.PORT || 3000);
const { app, storage } = await createApp();

const server = app.listen(port, '0.0.0.0', () => {
  console.log(`[fenix] servidor em http://0.0.0.0:${port} (banco: ${storage.kind})`);
});

async function shutdown(signal) {
  console.log(`[fenix] encerrando (${signal})`);
  server.close(async () => {
    await storage.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 4000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
