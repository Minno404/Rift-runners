// App Store Connect, from the command line: node store/store.mjs <step> ... Needs KEY_ID, ISSUER and KEY.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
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
const patch = (type, id, attributes, relationships) => api('PATCH', `/v1/${type}/${id}`, { data: { type, id, attributes, relationships } });
const one = (type, id) => ({ data: { type, id } });
const here = import.meta.dirname, L = JSON.parse(fs.readFileSync(path.join(here, 'listing.json')));
const app = (await get(`/v1/apps?filter[bundleId]=${BUNDLE}`)).data[0];
const version = (await get(`/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS`)).data.find(v => v.attributes.appVersionState !== 'READY_FOR_DISTRIBUTION');
const info = (await get(`/v1/apps/${app.id}/appInfos`)).data.find(i => i.attributes.state !== 'READY_FOR_DISTRIBUTION');
const versionText = async () => (await get(`/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data;
const boards = async () => (await get(`/v1/gameCenterDetails/${(await get(`/v1/apps/${app.id}/gameCenterDetail`)).data.id}/gameCenterLeaderboardsV2?limit=50`)).data;
const steps = {
  async texts() {
    await attempt('app info', async () => { for (const l of (await get(`/v1/appInfos/${info.id}/appInfoLocalizations`)).data) await patch('appInfoLocalizations', l.id, { subtitle: L.subtitle }); return 'ok'; });
    await attempt('version text', async () => { const all = await versionText(); for (const l of all) await patch('appStoreVersionLocalizations', l.id, { description: L.description.join('\n'), keywords: L.keywords, promotionalText: L.promotionalText }); return all.length; });
    await attempt('category', async () => { await patch('appInfos', info.id, undefined, { primaryCategory: one('appCategories', 'GAMES'), primarySubcategoryOne: one('appCategories', 'GAMES_ACTION'), primarySubcategoryTwo: one('appCategories', 'GAMES_ROLE_PLAYING') }); return 'ok'; });
    await attempt('content rights', async () => { await patch('apps', app.id, { contentRightsDeclaration: 'USES_THIRD_PARTY_CONTENT' }); return 'ok'; });
    await attempt('review notes', async () => {
      const old = (await get(`/v1/appStoreVersions/${version.id}/appStoreReviewDetail`).catch(() => ({}))).data, a = { notes: L.notes.join('\n'), demoAccountRequired: false };
      if (old) await patch('appStoreReviewDetails', old.id, a);
      else await api('POST', '/v1/appStoreReviewDetails', { data: { type: 'appStoreReviewDetails', attributes: a, relationships: { appStoreVersion: one('appStoreVersions', version.id) } } });
      return 'ok'; });
  },
  async age() {
    const none = ['alcoholTobaccoOrDrugUseOrReferences', 'gamblingSimulated', 'medicalOrTreatmentInformation', 'profanityOrCrudeHumor', 'sexualContentGraphicAndNudity', 'sexualContentOrNudity', 'horrorOrFearThemes', 'matureOrSuggestiveThemes', 'violenceRealisticProlongedGraphicOrSadistic', 'violenceRealistic'];
    const no = ['advertising', 'gambling', 'healthOrWellnessTopics', 'lootBox', 'messagingAndChat', 'parentalControls', 'ageAssurance', 'socialMedia', 'sharedLocation', 'datingAndRelationships', 'unrestrictedWebAccess', 'userGeneratedContent'];
    await patch('ageRatingDeclarations', info.id, { ...Object.fromEntries(none.map(k => [k, 'NONE'])), ...Object.fromEntries(no.map(k => [k, false])), violenceCartoonOrFantasy: 'FREQUENT', gunsOrOtherWeapons: 'FREQUENT', contests: 'FREQUENT' });
    const a = (await get(`/v1/appInfos/${info.id}`)).data.attributes; show('rating', a);
  },
  async free() {
    const p = (await get(`/v1/apps/${app.id}/appPricePoints?filter[territory]=AUS&limit=200`)).data.find(p => Number(p.attributes.customerPrice) === 0);
    await api('POST', '/v1/appPriceSchedules', { data: { type: 'appPriceSchedules', relationships: { app: one('apps', app.id), baseTerritory: one('territories', 'AUS'), manualPrices: { data: [{ type: 'appPrices', id: '${price}' }] } } },
      included: [{ type: 'appPrices', id: '${price}', attributes: { startDate: null }, relationships: { appPricePoint: one('appPricePoints', p.id) } }] });
    show('price', p.attributes);
  },
  async countries() {
    const all = (await get('/v1/territories?limit=200')).data.map(t => t.id);
    await api('POST', '/v2/appAvailabilities', { data: { type: 'appAvailabilities', attributes: { availableInNewTerritories: true }, relationships: { app: one('apps', app.id), territoryAvailabilities: { data: all.map(t => ({ type: 'territoryAvailabilities', id: '${' + t + '}' })) } } },
      included: all.map(t => ({ type: 'territoryAvailabilities', id: '${' + t + '}', attributes: { available: !L.notIn.includes(t) }, relationships: { territory: one('territories', t) } })) });
    show('countries', [all.length, 'not in', L.notIn]);
  },
  // supportUrl, privacyUrl and, once it is known, copyright from listing.json
  async links() {
    for (const l of await versionText()) await patch('appStoreVersionLocalizations', l.id, { supportUrl: L.supportUrl });
    for (const l of (await get(`/v1/appInfos/${info.id}/appInfoLocalizations`)).data) await patch('appInfoLocalizations', l.id, { privacyPolicyUrl: L.privacyUrl });
    if (L.copyright) await patch('appStoreVersions', version.id, { copyright: L.copyright });
    show('links', [L.supportUrl, L.privacyUrl, L.copyright || 'no copyright yet']);
  },
  // draft: puts the app and the 4 leaderboards in one submission. submit: also sends it to Apple, only on Halen's yes
  async draft(send) {
    if (!L.supportUrl || !L.privacyUrl || !L.copyright || !L.build) throw new Error('listing.json is not complete');
    const open = (await get(`/v1/reviewSubmissions?filter[app]=${app.id}&filter[platform]=IOS`)).data.find(s => s.attributes.state === 'READY_FOR_REVIEW');
    const sub = open || (await api('POST', '/v1/reviewSubmissions', { data: { type: 'reviewSubmissions', attributes: { platform: 'IOS' }, relationships: { app: one('apps', app.id) } } })).data;
    const count = async () => (await get(`/v1/reviewSubmissions/${sub.id}/items`)).data.length;
    if (await count() < 5) {
      const add = (rel, type, id) => api('POST', '/v1/reviewSubmissionItems', { data: { type: 'reviewSubmissionItems', relationships: { reviewSubmission: one('reviewSubmissions', sub.id), [rel]: one(type, id) } } });
      await attempt('app', async () => { await add('appStoreVersion', 'appStoreVersions', version.id); return 'added'; });
      for (const b of await boards()) await attempt(b.attributes.vendorIdentifier, async () => { await add('gameCenterLeaderboardVersion', 'gameCenterLeaderboardVersions', (await get(`/v2/gameCenterLeaderboards/${b.id}/versions`)).data[0].id); return 'added'; });
    }
    const n = await count(); show('items', n);
    if (send === true) { if (n !== 5) throw new Error('5 items are needed: the app and 4 leaderboards'); show('sent', (await patch('reviewSubmissions', sub.id, { submitted: true })).data.attributes); }
  },
  submit: () => steps.draft(true),
  // attaches the build whose number is in listing.json
  async build() {
    const b = (await get(`/v1/builds?filter[app]=${app.id}&filter[version]=${L.build}`)).data[0];
    if (b?.attributes.processingState !== 'VALID') throw new Error(`build ${L.build} is not ready`);
    await api('PATCH', `/v1/appStoreVersions/${version.id}/relationships/build`, one('builds', b.id));
    show('build', b.attributes.version);
  },
  // the game's week starts on Monday 00:00 UTC
  async week() {
    const b = (await boards()).find(b => b.attributes.vendorIdentifier === 'weekly.score');
    await patch('gameCenterLeaderboards', b.id, { recurrenceStartDate: '2026-12-28T00:00:00Z', recurrenceDuration: 'PT168H', recurrenceRule: 'FREQ=DAILY;INTERVAL=7' });
  },
  // replaces all screenshots with the files in store/screenshots/<type>/, in name order
  async screenshots() {
    for (const l of await versionText()) for (const type of fs.readdirSync(path.join(here, 'screenshots'))) {
      const dir = path.join(here, 'screenshots', type), old = (await get(`/v1/appStoreVersionLocalizations/${l.id}/appScreenshotSets`)).data.find(s => s.attributes.screenshotDisplayType === type);
      if (old) await api('DELETE', `/v1/appScreenshotSets/${old.id}`);
      const set = (await api('POST', '/v1/appScreenshotSets', { data: { type: 'appScreenshotSets', attributes: { screenshotDisplayType: type }, relationships: { appStoreVersionLocalization: one('appStoreVersionLocalizations', l.id) } } })).data, ids = [];
      for (const f of fs.readdirSync(dir).sort()) {
        const file = fs.readFileSync(path.join(dir, f));
        const s = (await api('POST', '/v1/appScreenshots', { data: { type: 'appScreenshots', attributes: { fileName: f, fileSize: file.length }, relationships: { appScreenshotSet: one('appScreenshotSets', set.id) } } })).data;
        for (const o of s.attributes.uploadOperations) { const r = await fetch(o.url, { method: o.method, headers: Object.fromEntries(o.requestHeaders.map(h => [h.name, h.value])), body: file.subarray(o.offset, o.offset + o.length) }); if (!r.ok) throw new Error(`${f} ${r.status}`); }
        await patch('appScreenshots', s.id, { uploaded: true, sourceFileChecksum: crypto.createHash('md5').update(file).digest('hex') }); ids.push(s.id);
      }
      await api('PATCH', `/v1/appScreenshotSets/${set.id}/relationships/appScreenshots`, { data: ids.map(id => ({ type: 'appScreenshots', id })) });
      for (let i = 0; i < 30; i++) {
        const now = (await get(`/v1/appScreenshotSets/${set.id}/appScreenshots`)).data.map(s => [s.attributes.fileName, s.attributes.assetDeliveryState.state, s.attributes.assetDeliveryState.errors]);
        if (now.every(x => x[1] !== 'UPLOAD_COMPLETE' && x[1] !== 'AWAITING_UPLOAD') || i === 29) { show(type, now); break; }
        await new Promise(r => setTimeout(r, 5000));
      }
    }
  },
  // reads only, and prints no contact details
  async state() {
    show('app', app.attributes);
    await attempt('versions', async () => (await get(`/v1/apps/${app.id}/appStoreVersions`)).data.map(v => [v.id, v.attributes]));
    await attempt('infos', async () => (await get(`/v1/apps/${app.id}/appInfos?include=primaryCategory,appInfoLocalizations,ageRatingDeclaration`)).included.map(x => [x.type, x.attributes]));
    await attempt('review contact filled in', async () => { const a = (await get(`/v1/appStoreVersions/${version.id}/appStoreReviewDetail`)).data.attributes; return ['contactFirstName', 'contactLastName', 'contactPhone', 'contactEmail', 'notes'].map(k => [k, !!a[k]]); }); // only yes or no: the logs can be public
    await attempt('builds', async () => (await get(`/v1/builds?filter[app]=${app.id}&limit=5&sort=-uploadedDate`)).data.map(b => [b.id, b.attributes.version, b.attributes.processingState, b.attributes.usesNonExemptEncryption]));
    await attempt('price', async () => (await get(`/v1/apps/${app.id}/appPriceSchedule?include=baseTerritory`)).included);
    await attempt('availability', async () => (await get(`/v1/apps/${app.id}/appAvailabilityV2`)).data);
    await attempt('submissions', async () => (await get(`/v1/reviewSubmissions?filter[app]=${app.id}`)).data.map(s => s.attributes));
    for (const b of await boards()) await attempt('board', async () => { const a = b.attributes, v = (await get(`/v2/gameCenterLeaderboards/${b.id}/versions`)).data;
      return [a.vendorIdentifier, a.scoreSortType, a.recurrenceStartDate, a.recurrenceRule, v.map(x => [x.id, x.attributes]), await Promise.all(v.map(async x => (await get(`/v2/gameCenterLeaderboardVersions/${x.id}/localizations`)).data.map(l => l.attributes)))]; });
  },
};
for (const s of process.argv.slice(2)) { console.log(`== ${s}`); await steps[s](); }
