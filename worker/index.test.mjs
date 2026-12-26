// language: JavaScript (ES module), file: worker/index.test.mjs, runtime: Node 18+ (node --test), target: entithyst-admin
// Unit tests for the Access JWT checks and the GitHub publish flow with fetch mocked out.

import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './index.js';

const TEAM = 'https://team.example';
const AUD = 'test-aud';
const REPO = 'EntithystProductions/Portfolio';
const ORIGIN = 'https://entithyst-admin.snowgame.workers.dev';

const key_pair = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true,
  ['sign', 'verify'],
);
const other_pair = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true,
  ['sign', 'verify'],
);
const public_jwk = {
  ...(await crypto.subtle.exportKey('jwk', key_pair.publicKey)),
  kid: 'key-1',
  alg: 'RS256',
  use: 'sig',
};

const b64url = (value) => Buffer.from(value).toString('base64url');
const now_seconds = () => Math.floor(Date.now() / 1000);

const sign_token = async (payload = {}, header = {}, private_key = key_pair.privateKey) => {
  const full_payload = {
    iss: TEAM,
    aud: AUD,
    email: 'editor@example.com',
    sub: 'user-1',
    iat: now_seconds(),
    exp: now_seconds() + 3600,
    ...payload,
  };
  const full_header = { alg: 'RS256', typ: 'JWT', kid: 'key-1', ...header };
  const head = b64url(JSON.stringify(full_header));
  const body = b64url(JSON.stringify(full_payload));
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', private_key, new TextEncoder().encode(`${head}.${body}`));
  return `${head}.${body}.${Buffer.from(signature).toString('base64url')}`;
};

const original_fetch = globalThis.fetch;

const with_mock_fetch = async (handler, run) => {
  globalThis.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url === `${TEAM}/cdn-cgi/access/certs`) {
      return Response.json({ keys: [public_jwk] });
    }
    return handler(url, init);
  };
  try {
    return await run();
  } finally {
    globalThis.fetch = original_fetch;
  }
};

const unexpected_fetch = async (url) => {
  throw new Error(`Unexpected fetch: ${url}`);
};

const assets_calls = [];
const make_env = (overrides = {}) => ({
  TEAM_DOMAIN: TEAM,
  POLICY_AUD: AUD,
  GITHUB_TOKEN: 'test-token',
  ASSETS: {
    fetch(request) {
      assets_calls.push(new URL(request.url).pathname);
      return new Response('asset', { status: 200 });
    },
  },
  ...overrides,
});

const api_request = (path, { token, headers = {}, ...init } = {}) => new Request(`${ORIGIN}${path}`, {
  ...init,
  headers: {
    ...(token ? { 'Cf-Access-Jwt-Assertion': token } : {}),
    ...headers,
  },
});

const encode_content = (value) => Buffer.from(JSON.stringify(value)).toString('base64');

const make_github_mock = (state) => async (url, init = {}) => {
  const method = (init.method || 'GET').toUpperCase();
  const parsed = new URL(url);
  assert.ok(parsed.pathname.startsWith(`/repos/${REPO}`), `unexpected GitHub path ${parsed.pathname}`);
  const path = parsed.pathname.slice(`/repos/${REPO}`.length);

  if (method === 'GET' && path === '/git/ref/heads/main') {
    if (state.ref_error) return Response.json({ message: 'error' }, { status: state.ref_error });
    return Response.json({ object: { sha: 'parent-sha' } });
  }
  if (method === 'GET' && path === '/git/commits/parent-sha') {
    return Response.json({ tree: { sha: 'base-tree' } });
  }
  if (method === 'GET' && path === '/contents/content.json') {
    return Response.json({ type: 'file', encoding: 'base64', sha: 'file-sha', content: encode_content(state.remote) });
  }
  if (method === 'POST' && path === '/git/blobs') {
    state.blobs = state.blobs || [];
    state.blobs.push(JSON.parse(init.body));
    return Response.json({ sha: `blob-${state.blobs.length}` });
  }
  if (method === 'POST' && path === '/git/trees') {
    state.tree = JSON.parse(init.body);
    return Response.json({ sha: 'new-tree' });
  }
  if (method === 'POST' && path === '/git/commits') {
    state.commit = JSON.parse(init.body);
    return Response.json({ sha: 'new-commit', html_url: `https://github.com/${REPO}/commit/new-commit` });
  }
  if (method === 'PATCH' && path === '/git/refs/heads/main') {
    state.patch = JSON.parse(init.body);
    return Response.json({ object: { sha: 'new-commit' } });
  }
  return Response.json({ message: 'Not Found' }, { status: 404 });
};

const base_content = {
  version: 1,
  site: { name: 'Entithyst Productions' },
  widgets: [{ id: 'hero-1', type: 'hero' }],
};

/* ---------- configuration ---------- */
test('refuses API requests when settings are missing or invalid', async () => {
  for (const key of ['TEAM_DOMAIN', 'POLICY_AUD', 'GITHUB_TOKEN']) {
    const env = make_env({ [key]: '' });
    const response = await worker.fetch(api_request('/api/session', { token: 'ignored' }), env);
    assert.equal(response.status, 503, key);
    assert.match((await response.json()).error, /not configured/i);
  }
  for (const value of ['http://team.example', 'https://team.example/path', 'not a url']) {
    const env = make_env({ TEAM_DOMAIN: value });
    const response = await worker.fetch(api_request('/api/session', { token: 'ignored' }), env);
    assert.equal(response.status, 503, value);
  }
});

test('rejects cross-site API requests', async () => {
  await with_mock_fetch(unexpected_fetch, async () => {
    const env = make_env();
    const token = await sign_token();
    const cross_origin = await worker.fetch(api_request('/api/session', {
      token, headers: { Origin: 'https://evil.example' },
    }), env);
    assert.equal(cross_origin.status, 403);
    assert.match((await cross_origin.json()).error, /cross-site/i);

    const cross_site_fetch = await worker.fetch(api_request('/api/session', {
      token, headers: { 'Sec-Fetch-Site': 'cross-site' },
    }), env);
    assert.equal(cross_site_fetch.status, 403);

    const same_site_fetch = await worker.fetch(api_request('/api/session', {
      token, headers: { 'Sec-Fetch-Site': 'same-site' },
    }), env);
    assert.equal(same_site_fetch.status, 403);

    const same_origin = await worker.fetch(api_request('/api/session', {
      token, headers: { Origin: ORIGIN, 'Sec-Fetch-Site': 'same-origin' },
    }), env);
    assert.equal(same_origin.status, 200);
  });
});

/* ---------- static assets ---------- */
test('passes non-API requests to the assets binding', async () => {
  assets_calls.length = 0;
  const response = await worker.fetch(new Request(`${ORIGIN}/admin/`), make_env());
  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'asset');
  assert.deepEqual(assets_calls, ['/admin/']);
});

/* ---------- Access JWT ---------- */
test('rejects API requests without an Access token', async () => {
  const response = await worker.fetch(api_request('/api/session'), make_env());
  assert.equal(response.status, 403);
  assert.match((await response.json()).error, /missing/i);
});

test('accepts a valid Access token and returns the session', async () => {
  await with_mock_fetch(unexpected_fetch, async () => {
    const token = await sign_token({ aud: ['other-app', AUD] });
    const response = await worker.fetch(api_request('/api/session', { token }), make_env());
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { email: 'editor@example.com', repo: REPO, branch: 'main' });
  });
});

test('ignores repo and branch overrides from the environment', async () => {
  const state = { remote: base_content };
  await with_mock_fetch(make_github_mock(state), async () => {
    const token = await sign_token();
    const env = make_env({ GITHUB_REPO: 'attacker/elsewhere', GITHUB_BRANCH: 'other' });
    const session = await worker.fetch(api_request('/api/session', { token }), env);
    assert.deepEqual(await session.json(), { email: 'editor@example.com', repo: REPO, branch: 'main' });
    const response = await worker.fetch(api_request('/api/publish', {
      token,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ base: base_content, content: base_content, files: {} }),
    }), env);
    assert.equal(response.status, 200);
    assert.equal(state.patch.sha, 'new-commit');
  });
});

test('rejects tokens with a bad signature, issuer, audience or lifetime', async () => {
  const good = await sign_token();
  const [head, body, signature] = good.split('.');
  const tampered_payload = b64url(JSON.stringify({
    iss: TEAM, aud: AUD, email: 'attacker@example.com', iat: now_seconds(), exp: now_seconds() + 3600,
  }));
  const cases = {
    tampered: `${head}.${tampered_payload}.${signature}`,
    wrong_key: await sign_token({}, {}, other_pair.privateKey),
    wrong_issuer: await sign_token({ iss: 'https://other-team.cloudflareaccess.com' }),
    wrong_audience: await sign_token({ aud: 'another-app' }),
    missing_expiry: await sign_token({ exp: undefined }),
    expired: await sign_token({ exp: now_seconds() - 3600 }),
    not_yet_valid: await sign_token({ exp: now_seconds() + 7200, nbf: now_seconds() + 3600 }),
    alg_none: `${b64url(JSON.stringify({ alg: 'none', kid: 'key-1' }))}.${body}.${signature}`,
    alg_hs256: `${b64url(JSON.stringify({ alg: 'HS256', kid: 'key-1' }))}.${body}.${signature}`,
    malformed: 'not-a-jwt',
  };
  await with_mock_fetch(unexpected_fetch, async () => {
    for (const [name, token] of Object.entries(cases)) {
      const response = await worker.fetch(api_request('/api/session', { token }), make_env());
      assert.equal(response.status, 403, name);
    }
  });
});

test('checks the token on unknown API routes too', async () => {
  await with_mock_fetch(unexpected_fetch, async () => {
    const no_token = await worker.fetch(api_request('/api/does-not-exist'), make_env());
    assert.equal(no_token.status, 403);
    const token = await sign_token();
    const not_found = await worker.fetch(api_request('/api/does-not-exist', { token }), make_env());
    assert.equal(not_found.status, 404);
    const root = await worker.fetch(api_request('/api', { token }), make_env());
    assert.equal(root.status, 404);
  });
});

/* ---------- content + publish ---------- */
test('returns the latest content.json from GitHub', async () => {
  const state = { remote: base_content };
  await with_mock_fetch(make_github_mock(state), async () => {
    const token = await sign_token();
    const response = await worker.fetch(api_request('/api/content', { token }), make_env());
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.deepEqual(body.content, base_content);
    assert.equal(body.sha, 'file-sha');
    assert.equal(body.branch, 'main');
  });
});

test('publishes content.json and uploads through the Git Data API', async () => {
  const content = {
    version: 1,
    site: { name: 'Entithyst Productions' },
    widgets: [{ id: 'videos-1', type: 'videos', items: [{ title: 'Clip', video: 'assets/uploads/abc-clip.mp4' }] }],
  };
  const upload_path = 'assets/uploads/abc-clip.mp4';
  const upload_data = Buffer.from('fake video bytes').toString('base64');
  const state = { remote: base_content };
  await with_mock_fetch(make_github_mock(state), async () => {
    const token = await sign_token();
    const response = await worker.fetch(api_request('/api/publish', {
      token,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ base: base_content, content, files: { [upload_path]: upload_data } }),
    }), make_env());
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.equal(body.branch, 'main');
    assert.equal(body.commit, 'new-commit');
    assert.deepEqual(body.files, [upload_path]);

    assert.equal(state.blobs.length, 1);
    assert.deepEqual(state.blobs[0], { content: upload_data, encoding: 'base64' });
    assert.equal(state.tree.base_tree, 'base-tree');
    assert.equal(state.tree.tree[0].path, 'content.json');
    assert.equal(state.tree.tree[0].content, `${JSON.stringify(content, null, 2)}\n`);
    assert.deepEqual(state.tree.tree[1], { path: upload_path, mode: '100644', type: 'blob', sha: 'blob-1' });
    assert.deepEqual(state.commit.parents, ['parent-sha']);
    assert.deepEqual(state.patch, { sha: 'new-commit', force: false });
  });
});

test('returns a conflict when GitHub content moved, and allows forcing', async () => {
  const changed = { ...base_content, site: { name: 'Changed elsewhere' } };
  const state = { remote: changed };
  await with_mock_fetch(make_github_mock(state), async () => {
    const token = await sign_token();
    const payload = { base: base_content, content: base_content, files: {} };
    const conflict = await worker.fetch(api_request('/api/publish', {
      token, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    }), make_env());
    assert.equal(conflict.status, 409);
    assert.equal((await conflict.json()).code, 'conflict');
    assert.equal(state.patch, undefined);

    const forced = await worker.fetch(api_request('/api/publish', {
      token,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, force: true }),
    }), make_env());
    assert.equal(forced.status, 200);
    assert.equal(state.patch.sha, 'new-commit');
  });
});

test('validates publish input and maps GitHub errors', async () => {
  const state = { remote: base_content };
  await with_mock_fetch(make_github_mock(state), async () => {
    const token = await sign_token();
    const send = (body) => worker.fetch(api_request('/api/publish', {
      token, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }), make_env());

    const unreferenced = await send({
      base: base_content,
      content: base_content,
      files: { 'assets/uploads/abc-clip.mp4': Buffer.from('x').toString('base64') },
    });
    assert.equal(unreferenced.status, 400);
    assert.match((await unreferenced.json()).error, /not referenced/i);

    const bad_path = await send({
      base: base_content,
      content: { ...base_content, widgets: [{ id: 'videos-1', type: 'videos', video: '../evil.txt' }] },
      files: { '../evil.txt': Buffer.from('x').toString('base64') },
    });
    assert.equal(bad_path.status, 400);
    assert.match((await bad_path.json()).error, /Invalid upload path/i);

    const not_json = await worker.fetch(api_request('/api/publish', {
      token, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{',
    }), make_env());
    assert.equal(not_json.status, 400);

    const missing_base = await send({ content: base_content, files: {} });
    assert.equal(missing_base.status, 400);
    assert.match((await missing_base.json()).error, /base is required/i);
  });

  const failing_state = { remote: base_content, ref_error: 401 };
  await with_mock_fetch(make_github_mock(failing_state), async () => {
    const token = await sign_token();
    const response = await worker.fetch(api_request('/api/publish', {
      token,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ base: base_content, content: base_content, files: {} }),
    }), make_env());
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /did not accept the server’s token/i);
  });
});

test('rejects wrong HTTP methods on API routes', async () => {
  await with_mock_fetch(unexpected_fetch, async () => {
    const token = await sign_token();
    const response = await worker.fetch(api_request('/api/session', { token, method: 'POST' }), make_env());
    assert.equal(response.status, 405);
  });
});
