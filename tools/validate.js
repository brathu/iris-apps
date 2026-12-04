#!/usr/bin/env node
// Checks catalog.json against the rules Iris applies (modules/apps/apps.js in brathu/iris), only stricter:
// Iris quietly skips a broken entry, this check fails on it, so a broken entry never reaches Iris.
//
//   node tools/validate.js              format, fields, images
//   node tools/validate.js --download   also download every installer and compare its size and SHA-256
//
// No dependencies, Node 18 or newer.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const CATEGORIES = ['video', 'music', 'streaming', 'social', 'tools'];
const TYPES = ['nsis', 'inno'];
const EXE_ROOTS = ['LOCALAPPDATA', 'PROGRAMFILES', 'PROGRAMFILES(X86)'];
const IMAGE = /\.(png|jpg|jpeg|webp|svg)$/i;

const errors = [];
const fail = (where, msg) => errors.push(where + ': ' + msg);
const isStr = (v, max) => typeof v === 'string' && v.trim() !== '' && v.length <= max;

function checkExe(where, s) {
  const m = typeof s === 'string' ? /^%([A-Z()0-9]+)%\\(.+)$/.exec(s) : null;
  if (!m) return fail(where, 'exe must look like %LOCALAPPDATA%\\Programs\\name\\App.exe');
  if (!EXE_ROOTS.includes(m[1])) return fail(where, 'exe may only start with ' + EXE_ROOTS.map(r => '%' + r + '%').join(', '));
  const parts = m[2].split('\\');
  if (parts.some(p => !p || p === '.' || p === '..' || /[:*?"<>|/]/.test(p))) fail(where, 'exe has an empty part, "..", or a forbidden character');
  if (!/\.exe$/i.test(parts[parts.length - 1])) fail(where, 'exe must end in .exe');
}

function checkInstallerUrl(where, u, repo) {
  let x;
  try {
    x = new URL(u);
  } catch (e) {
    return fail(where, 'installer.url is not an address');
  }
  const p = x.pathname.split('/');
  const ok =
    x.protocol === 'https:' &&
    x.hostname === 'github.com' &&
    !x.search &&
    !x.hash &&
    p.length === 7 &&
    (p[1] + '/' + p[2]).toLowerCase() === String(repo).toLowerCase() &&
    p[3] === 'releases' &&
    p[4] === 'download' &&
    !!p[5] &&
    /\.exe$/i.test(p[6]);
  if (!ok) fail(where, 'installer.url must be https://github.com/' + repo + '/releases/download/<tag>/<file>.exe');
}

function checkImage(where, rel) {
  if (!isStr(rel, 400)) return fail(where, 'must be a path like icons/app.png');
  if (/^[a-z]+:/i.test(rel) || rel.startsWith('/') || rel.split('/').includes('..')) return fail(where, 'must be a path inside this repository');
  if (!IMAGE.test(rel)) return fail(where, 'must be .png, .jpg, .webp or .svg');
  const f = path.join(ROOT, rel);
  if (!fs.existsSync(f)) return fail(where, rel + ' does not exist');
  if (fs.statSync(f).size > 1024 * 1024) fail(where, rel + ' is larger than 1 MB');
  if (/\.svg$/i.test(rel)) {
    const svg = fs.readFileSync(f, 'utf8');
    if (/<script|\son[a-z]+\s*=|<foreignObject|href\s*=\s*["']\s*(https?:|javascript:)/i.test(svg)) fail(where, rel + ' has scripts or links to the outside');
  }
}

function checkApp(a, i, seen) {
  const where = 'apps[' + i + ']' + (a && a.id ? ' (' + a.id + ')' : '');
  if (!a || typeof a !== 'object' || Array.isArray(a)) return fail(where, 'is not an object');
  if (typeof a.id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,59}$/.test(a.id)) fail(where, 'id: lower case letters, digits and "-" only');
  else if (seen.has(a.id)) fail(where, 'id is used twice');
  else seen.add(a.id);
  if (!isStr(a.name, 80)) fail(where, 'name is missing (at most 80 characters)');
  if (!CATEGORIES.includes(a.category)) fail(where, 'category must be one of ' + CATEGORIES.join(', '));
  if (!isStr(a.tagline, 120)) fail(where, 'tagline is missing (one sentence, at most 120 characters)');
  if (!isStr(a.description, 2000)) fail(where, 'description is missing (at most 2000 characters)');
  if (typeof a.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(a.color)) fail(where, 'color must be #rrggbb');
  checkImage(where + ' icon', a.icon);
  if (!Array.isArray(a.screenshots) || a.screenshots.length > 8) fail(where, 'screenshots must be a list (at most 8)');
  else a.screenshots.forEach((s, j) => checkImage(where + ' screenshots[' + j + ']', s));
  if (!isStr(a.license, 60)) fail(where, 'license is missing (SPDX name, e.g. MIT, GPL-3.0)');
  if (typeof a.repo !== 'string' || !/^[A-Za-z0-9_.\-]{1,100}\/[A-Za-z0-9_.\-]{1,100}$/.test(a.repo)) fail(where, 'repo must be owner/name on GitHub');
  if (a.website !== undefined && a.website !== '' && !(typeof a.website === 'string' && /^https:\/\//.test(a.website)))
    fail(where, 'website must start with https://');
  if (!isStr(a.version, 60)) fail(where, 'version is missing');
  const ins = a.installer;
  if (!ins || typeof ins !== 'object') return fail(where, 'installer is missing');
  checkInstallerUrl(where, ins.url, a.repo);
  if (typeof ins.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(ins.sha256)) fail(where, 'installer.sha256: 64 lower case hex digits');
  if (!Number.isInteger(ins.size) || ins.size <= 0) fail(where, 'installer.size: size in bytes');
  if (!TYPES.includes(ins.type)) fail(where, 'installer.type must be ' + TYPES.join(' or '));
  if (!['user', 'machine'].includes(ins.scope)) fail(where, 'installer.scope must be user or machine');
  else if (ins.scope === 'machine' && ins.type !== 'inno') fail(where, 'installer.scope machine only works with Inno Setup installers');
  if (typeof ins.url === 'string' && typeof a.version === 'string' && !ins.url.includes(a.version))
    console.warn('note: ' + where + ': the installer address does not contain the version ' + a.version);
  checkExe(where, a.exe);
}

// Download the installer and compare size and SHA-256 with the catalog
async function checkDownload(a) {
  const where = a.id;
  const r = await fetch(a.installer.url, { redirect: 'follow' });
  if (!r.ok) return fail(where, 'installer download: HTTP ' + r.status);
  const hash = crypto.createHash('sha256');
  let size = 0;
  for await (const chunk of r.body) {
    hash.update(chunk);
    size += chunk.length;
  }
  const sha = hash.digest('hex');
  if (size !== a.installer.size) fail(where, 'installer.size is ' + a.installer.size + ', the download has ' + size);
  if (sha !== a.installer.sha256) fail(where, 'installer.sha256 does not match, the download has ' + sha);
  console.log('ok ' + where + ': ' + size + ' bytes, ' + sha);
}

async function main() {
  let j;
  try {
    j = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalog.json'), 'utf8'));
  } catch (e) {
    console.error('catalog.json could not be read: ' + e.message);
    process.exit(1);
  }
  if (j.catalogVersion !== 1) fail('catalog', 'catalogVersion must be 1');
  if (typeof j.updated !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(j.updated)) fail('catalog', 'updated must be a date YYYY-MM-DD');
  if (!Array.isArray(j.apps)) fail('catalog', 'apps must be a list');
  const seen = new Set();
  (j.apps || []).forEach((a, i) => checkApp(a, i, seen));
  if (!errors.length && process.argv.includes('--download')) for (const a of j.apps) await checkDownload(a);
  if (errors.length) {
    console.error(errors.map(e => '✗ ' + e).join('\n'));
    process.exit(1);
  }
  console.log('catalog.json is fine: ' + j.apps.length + (j.apps.length === 1 ? ' app' : ' apps'));
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
