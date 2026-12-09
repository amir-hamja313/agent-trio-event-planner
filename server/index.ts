import 'dotenv/config';
import { createApp, parseAllowedOrigins } from './app.js';

const nodeEnv = process.env.NODE_ENV || 'development';
const clientOrigin = process.env.CLIENT_ORIGIN || '';
const allowedOrigins = parseAllowedOrigins(clientOrigin);

if (nodeEnv === 'production' && allowedOrigins.length === 0) {
  console.error(
    '[The Agent Trio] Startup aborted: CLIENT_ORIGIN must be set in production (e.g., https://your-service.run.app).'
  );
  process.exit(1);
}

const port = Number(process.env.PORT) || 8080;
const app = createApp({ nodeEnv, clientOrigin });

app.listen(port, '0.0.0.0', () => {
  console.log(
    `[The Agent Trio] API server listening on http://0.0.0.0:${port} (env=${nodeEnv})`
  );
});
