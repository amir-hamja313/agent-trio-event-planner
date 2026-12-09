import 'dotenv/config';
import { createApp, parseAllowedOrigins } from './app.js';

const nodeEnv = process.env.NODE_ENV || 'development';
const clientOrigin = process.env.CLIENT_ORIGIN || '';
const allowedOrigins = parseAllowedOrigins(clientOrigin);

if (nodeEnv === 'production' && allowedOrigins.length === 0) {
  console.warn(
    '[The Agent Trio] WARNING: CLIENT_ORIGIN is not set in production. Cross-origin requests will be rejected; same-origin requests remain allowed.'
  );
}

const port = Number(process.env.PORT) || 8080;
const app = createApp({ nodeEnv, clientOrigin });

app.listen(port, '0.0.0.0', () => {
  console.log(
    `[The Agent Trio] API server listening on http://0.0.0.0:${port} (env=${nodeEnv})`
  );
});
