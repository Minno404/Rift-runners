// App Store Connect, from the command line: node store/store.mjs <step> ... Needs KEY_ID, ISSUER and KEY.
import crypto from 'node:crypto';
const BUNDLE = 'io.github.minno404.twinstick', env = process.env;
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
function token() { // Apple allows 20 minutes at most
  const now = Math.floor(Date.now() / 1000), t = `${b64({ alg: 'ES256', kid: env.KEY_ID, typ: 'JWT' })}.${b64({ iss: env.ISSUER, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' })}`;
  return `${t}.${crypto.sign('sha256', Buffer.from(t), { key: env.KEY, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
}
async function api(method, path, body) {
  const r = await fetch(path.startsWith('http') ? path : `https://api.appstoreconnect.apple.com${path}`, { method, headers: { authorization: `Bearer ${token()}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const text = await r.text(), j = text ? JSON.parse(text) : {};
  if (!r.ok) throw new Error(`${method} ${path} ${r.status} ${(j.errors || []).map(e => `${e.code}: ${e.detail}`).join(' | ')}`);
  return j;
}
const get = p => api('GET', p);
const show = (name, x) => console.log(name, JSON.stringify(x));
const attempt = async (name, f) => { try { show(name, await f()); } catch (e) { console.log(name, 'ERROR', e.message); } };
const app = (await get(`/v1/apps?filter[bundleId]=${BUNDLE}`)).data[0];
const steps = {
  // reads only, and prints no contact details
  async state() {
    show('app', app.attributes);
    await attempt('versions', async () => (await get(`/v1/apps/${app.id}/appStoreVersions`)).data.map(v => [v.id, v.attributes]));
    await attempt('infos', async () => (await get(`/v1/apps/${app.id}/appInfos?include=primaryCategory,appInfoLocalizations,ageRatingDeclaration`)));
    await attempt('builds', async () => (await get(`/v1/builds?filter[app]=${app.id}&limit=5&sort=-uploadedDate`)).data.map(b => [b.id, b.attributes.version, b.attributes.processingState, b.attributes.usesNonExemptEncryption]));
    await attempt('price', async () => (await get(`/v1/apps/${app.id}/appPriceSchedule?include=manualPrices,baseTerritory`)));
    await attempt('availability', async () => (await get(`/v1/apps/${app.id}/appAvailabilityV2`)).data);
    await attempt('submissions', async () => (await get(`/v1/reviewSubmissions?filter[app]=${app.id}`)).data.map(s => s.attributes));
    const gc = (await get(`/v1/apps/${app.id}/gameCenterDetail`)).data;
    await attempt('boards', async () => (await get(`/v1/gameCenterDetails/${gc.id}/gameCenterLeaderboards?limit=50`)).data.map(b => [b.id, b.attributes]));
    await attempt('boards v2', async () => (await get(`/v1/gameCenterDetails/${gc.id}/gameCenterLeaderboardsV2?limit=50`)).data.map(b => [b.id, b.attributes]));
  },
};
for (const s of process.argv.slice(2)) { console.log(`== ${s}`); await steps[s](); }
