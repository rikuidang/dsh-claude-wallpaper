/**
 * scripts/release.mjs —— 用 GitHub REST API 发布 Release。
 *
 * 令牌只从环境变量 `GH_TOKEN` 读，不落盘、不进仓库、不打印。
 * api.github.com 在这台机器上时通时不通（实测 000 / 200 交替），所以每个请求
 * 都带重试与退避；失败时打印状态码与响应体，方便判断是网络还是权限。
 *
 * 用法：
 *   GH_TOKEN=ghp_xxx node scripts/release.mjs <tag> <标题> <正文文件> [附件路径...]
 */

import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const token = process.env.GH_TOKEN;
if (!token) {
  console.error('[release] GH_TOKEN missing');
  process.exit(1);
}

const [tag, title, bodyFile, ...assets] = process.argv.slice(2);
if (!tag || !title || !bodyFile) {
  console.error('[release] usage: <tag> <title> <bodyFile> [assets...]');
  process.exit(1);
}

const OWNER = 'rikuidang';
const REPO = 'dsh-claude-wallpaper';
const API = `https://api.github.com/repos/${OWNER}/${REPO}`;

/** 带重试的 fetch：api.github.com 偶发连不上，3 次退避后放弃。 */
async function call(url, init = {}, attempts = 5) {
  let last;
  for (let i = 1; i <= attempts; i += 1) {
    try {
      const res = await fetch(url, {
        ...init,
        headers: {
          Authorization: `token ${token}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'dsh-claude-wallpaper-release',
          ...(init.headers || {}),
        },
      });
      const text = await res.text();
      if (res.ok) return { ok: true, status: res.status, data: text ? JSON.parse(text) : null };
      last = { ok: false, status: res.status, text };
      // 4xx 不重试（除 429），网络/5xx 才重试
      if (res.status < 500 && res.status !== 429) return last;
    } catch (error) {
      last = { ok: false, status: 0, text: String(error && error.message ? error.message : error) };
    }
    await new Promise((r) => setTimeout(r, 1200 * i));
  }
  return last;
}

const body = readFileSync(bodyFile, 'utf8');

// 已存在就先删掉重发，保证可重跑
const existing = await call(`${API}/releases/tags/${encodeURIComponent(tag)}`);
if (existing.ok && existing.data) {
  const del = await call(`${API}/releases/${existing.data.id}`, { method: 'DELETE' });
  console.log(`existing release removed: ${del.status}`);
}

const created = await call(`${API}/releases`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    tag_name: tag,
    name: title,
    body,
    draft: false,
    prerelease: false,
  }),
});

if (!created.ok) {
  console.error(`[release] create failed: HTTP ${created.status}`);
  console.error(String(created.text || '').slice(0, 500));
  process.exit(1);
}

console.log(`release created: ${created.data.html_url}`);

for (const file of assets) {
  const name = basename(file);
  const uploadUrl = `${created.data.upload_url.split('{')[0]}?name=${encodeURIComponent(name)}`;
  const bytes = readFileSync(file);
  const up = await call(uploadUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(bytes.length) },
    body: bytes,
  });
  console.log(up.ok ? `asset uploaded: ${name}` : `asset failed: ${name} HTTP ${up.status}`);
}
