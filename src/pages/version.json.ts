import { version } from '../lib/build';
export const GET = () => Response.json({version});
