/**
 * Worker entry point (wrangler.toml `main`). The Workers runtime only allows the default
 * export (and entrypoint classes) here: any other named export, such as a constant, stops
 * the worker from starting ("Incorrect type for map entry"). The API lives in ./index.
 */
import { handle, type Env } from './index';

export default { fetch: (req: Request, env: Env) => handle(req, env) };
