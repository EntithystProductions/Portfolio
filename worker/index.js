// language: JavaScript (ES module), file: worker/index.js, runtime: Cloudflare Workers, target: entithyst-admin
// Serves the ADMIN=1 static build from env.ASSETS and exposes an Access-protected /api/* for publishing to GitHub.

// The editor only ever reads and writes this repository and branch.
const REPO = 'EntithystProductions/Portfolio';
const BRANCH = 'main';

const CLOCK_LEEWAY_SECONDS = 30;
const JWKS_TTL_MS = 5 * 60 * 1000;
const JWKS_MIN_REFRESH_MS = 10 * 1000;
const MAX_BODY_BYTES = 46 * 1024 * 1024;
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_TOTAL_UPLOAD_BYTES = 32 * 1024 * 1024;
const MAX_CONTENT_BYTES = 2 * 1024 * 1024;
const MAX_FILES = 40;

const UPLOAD_PATH_PATTERN = /^assets\/uploads\/[A-Za-z0-9][A-Za-z0-9._-]*$/;
const BASE64_PATTERN = /^[A-Za-z0-9+/]*={0,2}$/;
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

const text_encoder = new TextEncoder();
const text_decoder = new TextDecoder();

class RequestError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'RequestError';
    this.status = status;
  }
}

class GitHubError extends Error {
  constructor(result) {
    super(result && typeof result.status === 'number'
      ? github_failure_message(result)
      : 'GitHub returned an unexpected response. Try again in a minute.');
    this.name = 'GitHubError';
    this.upstream_status = result?.status ?? null;
  }
}

const json_response = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  },
});

const error_response = (status, error, code) => json_response(code ? { error, code } : { error }, status);

const is_plain_object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/* ---------- configuration ---------- */
const read_config = (env) => {
  const raw_domain = typeof env.TEAM_DOMAIN === 'string' ? env.TEAM_DOMAIN.trim() : '';
  const policy_aud = typeof env.POLICY_AUD === 'string' ? env.POLICY_AUD.trim() : '';
  const github_token = typeof env.GITHUB_TOKEN === 'string' ? env.GITHUB_TOKEN.trim() : '';

  let issuer = '';
  if (raw_domain) {
    try {
      const url = new URL(raw_domain);
      if (url.protocol === 'https:' && url.pathname === '/' && !url.search && !url.hash) issuer = url.origin;
    } catch { /* not a URL */ }
  }

  const missing = [];
  if (!issuer) missing.push('TEAM_DOMAIN');
  if (!policy_aud) missing.push('POLICY_AUD');
  if (!github_token) missing.push('GITHUB_TOKEN');
  return { issuer, policy_aud, github_token, missing };
};

/* Reject browser requests started by another site (CSRF), even with a valid Access cookie. */
const is_cross_site = (request, url) => {
  const origin = request.headers.get('Origin');
  if (origin && origin !== url.origin) return true;
  const fetch_site = request.headers.get('Sec-Fetch-Site');
  if (fetch_site && fetch_site !== 'same-origin' && fetch_site !== 'none') return true;
  return false;
};

/* ---------- Cloudflare Access JWT ---------- */
let jwks_cache = { issuer: '', keys: new Map(), fetched_at: 0 };

const load_jwks = async (issuer, force = false) => {
  const now = Date.now();
  const age = now - jwks_cache.fetched_at;
  const same_issuer = jwks_cache.issuer === issuer && jwks_cache.keys.size > 0;
  if (same_issuer && (!force ? age < JWKS_TTL_MS : age < JWKS_MIN_REFRESH_MS)) return jwks_cache.keys;

  const response = await fetch(`${issuer}/cdn-cgi/access/certs`, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Access certs request failed with ${response.status}`);
  const data = await response.json();
  const keys = new Map();
  for (const jwk of Array.isArray(data?.keys) ? data.keys : []) {
    if (jwk && jwk.kty === 'RSA' && jwk.alg === 'RS256' && typeof jwk.kid === 'string'
      && typeof jwk.n === 'string' && typeof jwk.e === 'string') keys.set(jwk.kid, jwk);
  }
  if (!keys.size) throw new Error('Access certs response has no usable keys');
  jwks_cache = { issuer, keys, fetched_at: now };
  return keys;
};

const decode_base64url = (value) => {
  if (!value || !BASE64URL_PATTERN.test(value)) throw new Error('Malformed base64url segment');
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

const verify_access_jwt = async (token, issuer, policy_aud) => {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Malformed token');
  const [header_part, payload_part, signature_part] = parts;

  let header;
  let payload;
  try {
    header = JSON.parse(text_decoder.decode(decode_base64url(header_part)));
    payload = JSON.parse(text_decoder.decode(decode_base64url(payload_part)));
  } catch {
    throw new Error('Malformed token');
  }
  if (!is_plain_object(header) || header.alg !== 'RS256') throw new Error('Unexpected signing algorithm');
  if (typeof header.kid !== 'string' || !header.kid) throw new Error('Missing key id');
  if (!is_plain_object(payload)) throw new Error('Malformed token payload');

  let keys = await load_jwks(issuer);
  let jwk = keys.get(header.kid);
  if (!jwk) {
    keys = await load_jwks(issuer, true);
    jwk = keys.get(header.kid);
  }
  if (!jwk) throw new Error('Unknown signing key');

  const key = await crypto.subtle.importKey(
    'jwk',
    { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', use: 'sig', ext: true },
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  let signature;
  try { signature = decode_base64url(signature_part); } catch { throw new Error('Malformed signature'); }
  const signed = text_encoder.encode(`${header_part}.${payload_part}`);
  const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature, signed);
  if (!valid) throw new Error('Signature verification failed');

  const now = Math.floor(Date.now() / 1000);
  if (payload.iss !== issuer) throw new Error('Issuer mismatch');
  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!audiences.includes(policy_aud)) throw new Error('Audience mismatch');
  if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) throw new Error('Missing expiry');
  if (now > payload.exp + CLOCK_LEEWAY_SECONDS) throw new Error('Token expired');
  if (typeof payload.nbf === 'number' && now + CLOCK_LEEWAY_SECONDS < payload.nbf) throw new Error('Token not valid yet');
  if (typeof payload.iat === 'number' && now + CLOCK_LEEWAY_SECONDS < payload.iat) throw new Error('Token issued in the future');
  return payload;
};

/* ---------- GitHub ---------- */
const github_failure_message = (result) => {
  switch (result.status) {
    case 401: return 'GitHub did not accept the server’s token. Update the GITHUB_TOKEN secret.';
    case 403: return 'The GitHub token cannot write to this repository. Give it Contents read and write.';
    case 404: return 'GitHub cannot find the repository, branch, or file with the server’s token.';
    case 422: return 'GitHub refused the change, most likely because the branch moved or is protected. Try publishing again, or publish to another branch.';
    default: return `GitHub returned error ${result.status}. Try again in a minute.`;
  }
};

// Every GitHub call the Worker makes goes through here, scoped to REPO.
const github_request = async (cfg, path, options = {}) => {
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${cfg.github_token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'entithyst-admin',
  };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`https://api.github.com/repos/${REPO}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await response.text();
  let data = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = null; }
  }
  return { ok: response.ok, status: response.status, data };
};

const decode_base64 = (value) => {
  const clean = String(value || '').replace(/\s+/g, '');
  if (!clean || clean.length % 4 !== 0 || !BASE64_PATTERN.test(clean)) throw new Error('Invalid base64 data');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

const branch_ref = (branch) => branch.split('/').map(encodeURIComponent).join('/');

const fetch_remote_content = async (cfg) => {
  const result = await github_request(cfg, `/contents/content.json?ref=${encodeURIComponent(BRANCH)}`);
  if (result.status === 404) return null;
  if (!result.ok) throw new GitHubError(result);
  try {
    const data = result.data;
    if (!data || data.type !== 'file' || data.encoding !== 'base64' || typeof data.content !== 'string') {
      throw new Error('Unexpected contents response');
    }
    const content = JSON.parse(text_decoder.decode(decode_base64(data.content)));
    return { content, sha: data.sha };
  } catch (error) {
    console.error(`Could not read ${REPO}@${BRANCH}/content.json: ${error instanceof Error ? error.message : error}`);
    throw new GitHubError(null);
  }
};

const validate_content = (content) => {
  if (!is_plain_object(content) || !is_plain_object(content.site) || !Array.isArray(content.widgets)) {
    throw new RequestError('content must include a site object and a widgets array.');
  }
  for (const widget of content.widgets) {
    if (!is_plain_object(widget) || typeof widget.type !== 'string') {
      throw new RequestError('Every widget needs a type.');
    }
  }
  const text = JSON.stringify(content);
  if (text.length > MAX_CONTENT_BYTES) throw new RequestError('content.json is too large.');
  return text;
};

const validate_files = (files, content_text) => {
  const entries = [];
  if (files === undefined || files === null) return entries;
  if (!is_plain_object(files)) throw new RequestError('files must map upload paths to base64 data.');
  const paths = Object.keys(files);
  if (paths.length > MAX_FILES) throw new RequestError('Too many files in one publish.');
  let total = 0;
  for (const path of paths) {
    if (!UPLOAD_PATH_PATTERN.test(path)) throw new RequestError(`Invalid upload path: ${path}`);
    if (!content_text.includes(`"${path}"`)) throw new RequestError(`Upload is not referenced by the site: ${path}`);
    const data = files[path];
    if (typeof data !== 'string' || !data || data.length % 4 !== 0 || !BASE64_PATTERN.test(data)) {
      throw new RequestError(`Invalid base64 data for ${path}`);
    }
    const padding = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0;
    const size = (data.length / 4) * 3 - padding;
    if (size > MAX_FILE_BYTES) throw new RequestError(`${path} is over the 25 MB limit.`);
    total += size;
    if (total > MAX_TOTAL_UPLOAD_BYTES) {
      throw new RequestError('Uploads in one publish must total 32 MB or less. Publish fewer files at once.');
    }
    entries.push([path, data]);
  }
  return entries;
};

const publish = async (cfg, body, payload) => {
  if (!is_plain_object(body)) throw new RequestError('Request body must be a JSON object.');
  const content_text = validate_content(body.content);
  const pretty_text = `${JSON.stringify(body.content, null, 2)}\n`;
  const files = validate_files(body.files, content_text);
  const force = body.force === true;
  if (!force && body.base === undefined) throw new RequestError('base is required unless force is true.');

  const ref_result = await github_request(cfg, `/git/ref/heads/${branch_ref(BRANCH)}`);
  if (!ref_result.ok) throw new GitHubError(ref_result);
  const parent_sha = ref_result.data?.object?.sha;
  if (typeof parent_sha !== 'string' || !parent_sha) throw new GitHubError(null);

  const parent_result = await github_request(cfg, `/git/commits/${parent_sha}`);
  if (!parent_result.ok) throw new GitHubError(parent_result);
  const base_tree = parent_result.data?.tree?.sha;
  if (typeof base_tree !== 'string' || !base_tree) throw new GitHubError(null);

  const remote = await fetch_remote_content(cfg);
  if (!force && remote && JSON.stringify(remote.content) !== JSON.stringify(body.base)) {
    return error_response(409, 'The site changed on GitHub since you opened the editor.', 'conflict');
  }

  const tree = [{ path: 'content.json', mode: '100644', type: 'blob', content: pretty_text }];
  for (const [path, data] of files) {
    const blob_result = await github_request(cfg, '/git/blobs', { method: 'POST', body: { content: data, encoding: 'base64' } });
    if (!blob_result.ok) throw new GitHubError(blob_result);
    const blob_sha = blob_result.data?.sha;
    if (typeof blob_sha !== 'string' || !blob_sha) throw new GitHubError(null);
    tree.push({ path, mode: '100644', type: 'blob', sha: blob_sha });
  }

  const tree_result = await github_request(cfg, '/git/trees', { method: 'POST', body: { base_tree, tree } });
  if (!tree_result.ok) throw new GitHubError(tree_result);
  const tree_sha = tree_result.data?.sha;
  if (typeof tree_sha !== 'string' || !tree_sha) throw new GitHubError(null);

  const commit_result = await github_request(cfg, '/git/commits', {
    method: 'POST',
    body: { message: 'Update site content from the editor', tree: tree_sha, parents: [parent_sha] },
  });
  if (!commit_result.ok) throw new GitHubError(commit_result);
  const commit_sha = commit_result.data?.sha;
  if (typeof commit_sha !== 'string' || !commit_sha) throw new GitHubError(null);

  const update_result = await github_request(cfg, `/git/refs/heads/${branch_ref(BRANCH)}`, {
    method: 'PATCH',
    body: { sha: commit_sha, force: false },
  });
  if (!update_result.ok) throw new GitHubError(update_result);

  console.log(`Published ${REPO}@${BRANCH} ${commit_sha} by ${payload.email || 'unknown'}`);
  return json_response({
    ok: true,
    repo: REPO,
    branch: BRANCH,
    commit: commit_sha,
    files: files.map(([path]) => path),
    url: commit_result.data?.html_url || `https://github.com/${REPO}/commit/${commit_sha}`,
  });
};

/* ---------- API ---------- */
const handle_api = async (request, url, payload, cfg) => {
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
  const method = request.method.toUpperCase();
  try {
    if (path === '/api/session') {
      if (method !== 'GET') return error_response(405, 'Method not allowed.');
      return json_response({ email: payload.email || null, repo: REPO, branch: BRANCH });
    }
    if (path === '/api/content') {
      if (method !== 'GET') return error_response(405, 'Method not allowed.');
      const remote = await fetch_remote_content(cfg);
      if (!remote) return error_response(404, `content.json was not found in ${REPO}@${BRANCH}.`);
      return json_response({ repo: REPO, branch: BRANCH, content: remote.content, sha: remote.sha });
    }
    if (path === '/api/publish') {
      if (method !== 'POST') return error_response(405, 'Method not allowed.');
      const declared = Number(request.headers.get('content-length') || 0);
      if (declared > MAX_BODY_BYTES) return error_response(413, 'That publish is too large. Publish fewer or smaller files at once.');
      const raw = await request.text();
      if (raw.length > MAX_BODY_BYTES) return error_response(413, 'That publish is too large. Publish fewer or smaller files at once.');
      let body;
      try { body = JSON.parse(raw); } catch { return error_response(400, 'Request body must be valid JSON.'); }
      return await publish(cfg, body, payload);
    }
    return error_response(404, 'Unknown API route.');
  } catch (error) {
    if (error instanceof RequestError) return error_response(error.status, error.message);
    if (error instanceof GitHubError) {
      console.error(`GitHub API error (${error.upstream_status ?? 'no status'}): ${error.message}`);
      return error_response(502, error.message);
    }
    console.error(`API error: ${error instanceof Error ? error.stack || error.message : String(error)}`);
    return error_response(500, 'The editor API hit an unexpected error. Try again in a minute.');
  }
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api' && !url.pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
    }

    const cfg = read_config(env);
    if (cfg.missing.length) {
      console.error(`entithyst-admin is missing configuration: ${cfg.missing.join(', ')}`);
      return error_response(503, 'The editor API is not configured yet.');
    }

    if (is_cross_site(request, url)) {
      return error_response(403, 'Cross-site requests are not allowed.');
    }

    const token = request.headers.get('Cf-Access-Jwt-Assertion');
    if (!token) return error_response(403, 'Cloudflare Access token is missing.');
    let payload;
    try {
      payload = await verify_access_jwt(token, cfg.issuer, cfg.policy_aud);
    } catch (error) {
      console.error(`Rejected Access token: ${error instanceof Error ? error.message : 'unknown error'}`);
      return error_response(403, 'Cloudflare Access token is invalid.');
    }
    return handle_api(request, url, payload, cfg);
  },
};
