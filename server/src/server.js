import 'dotenv/config';
import app from './app.js';
import { connectDatabase } from './config/connectDatabase.js';

const port = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
    await connectDatabase();

    app.listen(port, () => {
      console.log(`[Server] Vigil API listening on http://localhost:${port}`);
    });
  } catch (error) {
    console.error(`[Server] Startup aborted: ${error.message}`);
    process.exit(1);
  }
}

startServer();
