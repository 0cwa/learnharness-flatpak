// Run from stdin using the installed Electron executable in Node mode.
import { strict as assert } from 'node:assert';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';

const root = '/app/learnharness/resources/server/standalone';
const require = createRequire(root + '/server.js');
for (const name of ['@resvg/resvg-js', 'sherpa-onnx-node']) {
  require(name);
  console.log('Loaded', name);
}
const home = mkdtempSync(tmpdir() + '/lh-smoke-');
const provider = createServer((req, res) => {
  if (req.url === '/v1/chat/completions') {
    req.resume();
    res.writeHead(200, {'content-type':'text/event-stream'});
    for (const [delta, finish_reason] of [
      [{role:'assistant', content:'flatpak-practice-reply'}, null], [{}, 'stop'],
    ]) {
      const chunk = {id:'test', object:'chat.completion.chunk', created:1234567890,
        model:'flatpak-test-model', choices:[{index:0,delta,finish_reason}]};
      res.write('data: '+JSON.stringify(chunk)+'\n\n');
    }
    return res.end('data: [DONE]\n\n');
  }
  if (req.url !== '/v1/models') return res.writeHead(404).end();
  res.setHeader('content-type','application/json');
  res.end(JSON.stringify({data:[{id:'flatpak-test-model'}]}));
});
async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
}
const baseUrl = 'http://127.0.0.1:' + await listen(provider) + '/v1';
let chatId;
async function boot(connect) {
  const probe = createServer();
  const port = await listen(probe);
  probe.close();
  const origin = 'http://127.0.0.1:' + port;
  const child = spawn(process.execPath, ['server.js'], {
    cwd:root, stdio:['ignore','inherit','inherit','ipc'],
    env:{HOME:home, NODE_ENV:'production', HOSTNAME:'127.0.0.1', PORT:String(port),
      ELECTRON_RUN_AS_NODE:'1', LH_DATA_DIR:home+'/data', LH_AUTH_FILE:home+'/auth.json'},
  });
  const exit = once(child, 'exit');
  try {
    const deadline = Date.now()+30000;
    while (true) {
      assert(child.exitCode === null && Date.now() < deadline, 'server failed to boot');
      const response = await fetch(origin).catch(() => null);
      if (response) {
        assert.equal(response.status, 200);
        assert((await response.text()).includes('data-testid="session-list"'));
        break;
      }
      await delay(150);
    }
    for (const route of ['graph','models','settings','plugins']) {
      const result = await fetch(origin+'/api/'+route);
      assert.equal(result.status, 200, route);
      await result.json();
    }
    const endpoint = origin+'/api/custom-provider';
    const current = await fetch(endpoint);
    if (connect) {
      const save = await fetch(endpoint, {method:'POST',
        headers:{origin, 'content-type':'application/json','if-match':current.headers.get('etag')},
        body:JSON.stringify({baseUrl,authMode:'keyless'})});
      assert.equal(save.status, 200, await save.text());
      async function send(path, body, method='POST') {
        const response = await fetch(origin+'/api/'+path, {method,
          headers:{origin, 'content-type':'application/json'}, body:JSON.stringify(body)});
        const result = await response.text();
        assert(response.ok, path+': '+result.slice(0,500));
        return result;
      }
      chatId = JSON.parse(await send('chats', {kind:'practice',title:'Flatpak test'})).id;
      await send('chats/'+chatId+'/settings',
        {model:{provider:'custom',id:'flatpak-test-model'}}, 'PUT');
      await send('chat', {chatId,input:{type:'text',text:'Test the installed tutor.'}});
    }
    const history = await (await fetch(origin+'/api/chats/'+chatId)).text();
    assert(history.includes('flatpak-practice-reply'), history.slice(-600));
    assert.match(await (await fetch(origin+'/api/settings')).text(), /flatpak-test-model/);
  } finally {
    child.kill();
    await exit;
  }
}
try {
  await boot(true);
  await boot(false);
  console.log('Installed server, provider discovery and persistence passed');
} finally {
  provider.close();
  rmSync(home, {recursive:true, force:true});
}
