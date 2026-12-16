import 'server-only';
import { getDeps } from './deps';
import { makeHandlers } from './handlers';

export const handlers = makeHandlers(getDeps);
