import fs from 'node:fs/promises';
import dotenv from 'dotenv';
import { createRedditConnect } from '../src/services/redditConnect.js';
import { redditConfig } from '../src/services/redditAuth.js';

const envPath = new URL('../.env', import.meta.url);
dotenv.config({ path: envPath });
try {
  const connection = await createRedditConnect({ config: redditConfig(), saveToken: async token => {
    const previous = await fs.readFile(envPath, 'utf8').catch(error => { if (error.code === 'ENOENT') return ''; throw error; });
    const line = `REDDIT_REFRESH_TOKEN=${JSON.stringify(token)}`;
    const updated = /^REDDIT_REFRESH_TOKEN=.*$/m.test(previous)
      ? previous.replace(/^REDDIT_REFRESH_TOKEN=.*$/m, () => line) : `${previous.trimEnd()}\n${line}\n`;
    await fs.writeFile(envPath, updated, { mode: 0o600 });
    console.log('Reddit authorization saved to backend/.env. Restart Nightfeed.');
    setImmediate(() => connection.close());
  } });
  console.log('After Reddit approves your app, open this URL on this computer and authorize read/history access:');
  console.log(connection.authorizationUrl);
  console.log('The local connection window expires in five minutes. Tokens will not be printed.');
} catch (error) {
  console.error(error.code === 'REDDIT_NOT_CONFIGURED' ? error.message : 'Unable to start Reddit connection. Check configuration and port 8765.');
  process.exitCode = 1;
}
