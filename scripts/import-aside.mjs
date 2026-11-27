#!/usr/bin/env node
/* 실행DAY 11/28 · 상품 가져오기 키트 (runday-import/1)
 *
 * Aside 브라우저에 열려 있는 "내가 판매처에 올린 내 상품" 페이지를 읽어서
 * imports/<날짜-시각>/products.json 과 사진 파일로 저장해요. 가게 장부에는 손대지 않아요(등록은 Codex 가 이어서 해요).
 * 판매처 화면에서는 읽기만 해요. 구매·수정·발행·로그인 입력을 하지 않아요.
 *
 * 사용법
 *   node scripts/import-aside.mjs                 Aside 에 지금 열려 있는 스마트스토어·쿠팡 탭을 모두 읽기
 *   node scripts/import-aside.mjs <주소> [<주소>]  그 주소만 읽기 (열려 있으면 그 탭, 없으면 새 탭으로 열기)
 *   node scripts/import-aside.mjs --list [<목록 주소>] --max 12   스토어 목록에서 상품을 모아 차례로 읽기
 *   옵션: --out imports  --no-images  --wait 60(보안 확인을 사람이 풀 때까지 기다리는 초)
 */
import {spawn} from 'node:child_process'
import {mkdir, writeFile} from 'node:fs/promises'
import path from 'node:path'

const argv = process.argv.slice(2)
const flag = name => { const i = argv.indexOf(name); if (i < 0) return null; const v = argv[i + 1]; argv.splice(i, v && !v.startsWith('--') ? 2 : 1); return v && !v.startsWith('--') ? v : true }
if (argv.includes('--help') || argv.includes('-h') || argv.includes('도움말')) {
  console.log(`상품 가져오기 (Aside)
  node scripts/import-aside.mjs                  Aside 에 열려 있는 스마트스토어·쿠팡 탭을 모두 읽어요
  node scripts/import-aside.mjs <상품 주소>...    그 주소만 읽어요
  node scripts/import-aside.mjs --list [목록 주소] --max 12   스토어 목록에서 상품을 모아 읽어요
  --out imports   저장 폴더     --no-images   사진 내려받기 생략     --wait 60   보안 확인 대기(초, 기본 0)`)
  process.exit(0)
}
const outRoot = flag('--out') || 'imports'
const noImages = !!flag('--no-images')
const wait = Number(flag('--wait') || 0)
const max = Math.max(1, Math.min(Math.trunc(Number(flag('--max') || 12)) || 12, 40))
const listFlag = flag('--list')
const listMode = !!listFlag
const urls = argv.filter(a => /^https?:\/\//.test(a))
if (typeof listFlag === 'string' && /^https?:\/\//.test(listFlag)) urls.unshift(listFlag)

/* ───────── 판매처 화면 안에서 도는 추출기 (브라우저에서 실행, 읽기만) ───────── */
const EXTRACT = async () => {
  const T = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim()
  const num = s => { const n = parseInt(String(s == null ? '' : s).replace(/[^0-9]/g, ''), 10); return Number.isFinite(n) ? n : null }
  const abs = u => { try { return new URL(String(u).trim(), location.href).href.replace(/^http:/, 'https:') } catch { return '' } }
  const uniq = a => [...new Set(a.filter(Boolean))]
  const host = location.hostname
  const platform = /coupang\.com$/.test(host) ? 'coupang' : /naver\.com$/.test(host) ? 'smartstore' : 'other'
  const out = {platform, sourceUrl: location.href.split('#')[0], pageTitle: document.title, notes: []}
  const head = T((document.body && document.body.innerText || '').slice(0, 1200))
  if (/보안 확인을 완료해 주세요|자동입력 방지|로봇이 아닙니다|비정상적인 접근|Access Denied|Pardon Our Interruption/.test(head)) return {...out, kind: 'blocked', blocked: 'captcha'}
  if (/nid\.naver\.com|login\.coupang\.com|\/login/.test(location.href)) return {...out, kind: 'blocked', blocked: 'login'}

  const idMatch = platform === 'coupang' ? location.pathname.match(/\/products\/(\d+)/) : location.pathname.match(/\/products\/(\d+)/)
  const lds = []
  document.querySelectorAll('script[type="application/ld+json"]').forEach(s => { try { const j = JSON.parse(s.textContent); (Array.isArray(j) ? j : j['@graph'] || [j]).forEach(x => x && lds.push(x)) } catch {} })
  const ldP = lds.find(x => /Product/.test(String(x['@type'])))
  const meta = n => { const m = document.querySelector(`meta[property="${n}"],meta[name="${n}"]`); return m ? T(m.content) : '' }
  const isProduct = !!idMatch || !!ldP || /product/.test(meta('og:type'))

  /* 목록 화면: 상품 링크만 모아서 돌려줘요 */
  const collectList = () => {
    const seen = new Set(), list = []
    document.querySelectorAll(platform === 'coupang' ? 'a[href*="/vp/products/"]' : 'a[href*="/products/"]').forEach(a => {
      let u; try { u = new URL(a.href, location.href) } catch { return }
      if (!/\/products\/\d+/.test(u.pathname)) return
      if (host === 'brand.naver.com' && (u.hostname !== host || u.pathname.split('/')[1] !== location.pathname.split('/')[1])) return
      const keep = new URLSearchParams(); ['itemId', 'vendorItemId'].forEach(k => u.searchParams.get(k) && keep.set(k, u.searchParams.get(k)))
      const url = u.origin + u.pathname + (platform === 'coupang' && [...keep].length ? '?' + keep : '')
      const key = u.origin + u.pathname; if (seen.has(key)) return
      const root = a.closest('li') || a; const img = root.querySelector('img')
      const name = T((img && img.alt) || a.textContent).slice(0, 120); if (!name) return
      const pm = T(root.innerText).match(/([0-9][0-9,]{2,})\s*원/)
      seen.add(key); list.push({name, price: pm ? num(pm[1]) : null, image: img ? abs(img.currentSrc || img.src || img.dataset.src || '') : '', url})
    })
    return list
  }
  if (!isProduct) return {...out, kind: 'list', list: collectList().slice(0, 80)}

  /* 아래로 내려 늦게 뜨는 상세 이미지를 불러와요 (클릭은 「상세정보 펼쳐보기」만) */
  for (const b of document.querySelectorAll('button, a[role="button"]')) { const t = T(b.innerText); if (/^(상세정보|상품정보|상품상세)\s?(펼쳐보기|더보기)/.test(t) && t.length < 20) { try { b.click() } catch {} break } }
  let lastH = 0
  for (let i = 0; i < 40; i++) { window.scrollBy(0, Math.round(innerHeight * 1.4)); await new Promise(r => setTimeout(r, 260)); const h = document.documentElement.scrollHeight; if (scrollY + innerHeight >= h - 4 && h === lastH) break; lastH = h }
  window.scrollTo(0, 0); await new Promise(r => setTimeout(r, 400))

  /* 1) 스마트스토어: 화면이 쓰는 상품 데이터에서 직접 읽기 */
  let sp = null
  const st = window.__PRELOADED_STATE__
  if (st && typeof st === 'object') {
    const no = idMatch ? idMatch[1] : '', seen = new Set(), cands = []
    ;(function walk(o, d) {
      if (!o || typeof o !== 'object' || d > 7 || seen.has(o)) return; seen.add(o)
      if (typeof o.name === 'string' && (o.salePrice != null || o.discountedSalePrice != null)) cands.push(o)
      for (const k in o) { try { walk(o[k], d + 1) } catch {} }
    })(st, 0)
    const score = o => ([o.id, o.channelProductNo, o.productNo].map(String).includes(no) ? 1000 : 0) + Object.keys(o).length
    sp = cands.sort((a, b) => score(b) - score(a))[0] || null
  }
  const offer = ldP ? (Array.isArray(ldP.offers) ? ldP.offers[0] : ldP.offers) || {} : {}
  const strike = offer.priceSpecification && /Strikethrough|ListPrice/i.test(String(offer.priceSpecification.priceType || '')) ? num(offer.priceSpecification.price) : null

  out.kind = 'product'
  out.sourceId = idMatch ? idMatch[1] : ''
  out.name = T((sp && sp.name) || (ldP && ldP.name) || (document.querySelector('h1') || {}).innerText || meta('og:title').replace(/\s*[-|:]\s*[^-|:]*$/, ''))

  /* 가격: price = 정가(할인 전), salePrice = 지금 파는 값(정가보다 쌀 때만) */
  let listPrice = sp ? num(sp.salePrice) : strike
  let nowPrice = sp ? num((sp.benefitsView && (sp.benefitsView.discountedSalePrice ?? sp.benefitsView.mobileDiscountedSalePrice)) ?? sp.discountedSalePrice ?? sp.salePrice) : num(offer.price ?? offer.lowPrice)
  if (!nowPrice) { const m = T((document.querySelector('main') || document.body).innerText.slice(0, 2500)).match(/([0-9][0-9,]{2,})\s*원/); nowPrice = m ? num(m[1]) : null; if (nowPrice) out.notes.push('가격을 화면 글자에서 읽었어요. 숫자를 한 번 확인해 주세요.') }
  if (!listPrice || (nowPrice && listPrice < nowPrice)) listPrice = nowPrice
  out.price = listPrice; out.salePrice = nowPrice && listPrice && nowPrice < listPrice ? nowPrice : null
  if (!out.price) out.notes.push('가격을 찾지 못했어요.')

  /* 품절·재고 */
  const buyText = T((document.querySelector('.prod-atf, [class*="product_info"], main') || document.body).innerText.slice(0, 2500))
  out.soldOut = /OutOfStock/i.test(String(offer.availability || '')) || (sp && (sp.productStatusType === 'OUTOFSTOCK' || sp.stockQuantity === 0)) || /일시품절|품절된 상품|구매하실 수 없는 상품/.test(buyText)
  out.stock = sp && Number.isFinite(sp.stockQuantity) ? sp.stockQuantity : null

  /* 옵션 */
  out.options = []
  if (sp && Array.isArray(sp.optionCombinations) && sp.optionCombinations.length) {
    const groups = (Array.isArray(sp.options) ? sp.options : []).map(g => T(g.groupName || g.name)).filter(Boolean)
    out.options.push({group: groups.join(' / ') || '옵션', values: sp.optionCombinations.slice(0, 60).map(c => ({name: [c.optionName1, c.optionName2, c.optionName3, c.optionName4].map(T).filter(Boolean).join(' / '), extraPrice: num(c.price) || 0, stock: Number.isFinite(c.stockQuantity) ? c.stockQuantity : null})).filter(v => v.name)})
  } else if (sp && Array.isArray(sp.simpleOptions || sp.optionStandards)) {
    const arr = sp.simpleOptions || sp.optionStandards
    out.options.push({group: T(arr[0] && (arr[0].groupName || arr[0].name)) || '옵션', values: arr.slice(0, 60).map(c => ({name: T(c.optionName || c.name || c.value), extraPrice: 0, stock: null})).filter(v => v.name)})
  } else {
    document.querySelectorAll('.option-picker-container, [class*="option-picker"]').forEach(box => {
      const t = T(box.innerText); const m = t.match(/^([^:：]{1,20})[:：]\s*(.+)$/)
      const vals = uniq([...box.querySelectorAll('li, [role="option"], button')].map(e => T(e.innerText).split(' ')[0] && T(e.innerText).slice(0, 40)))
      if (m) out.options.push({group: T(m[1]), values: (vals.length > 1 ? vals : [T(m[2]).slice(0, 40)]).map(name => ({name, extraPrice: 0, stock: null}))})
    })
    document.querySelectorAll('select').forEach(sel => { const vals = [...sel.options].map(o => T(o.textContent)).filter(v => v && !/선택|옵션/.test(v)); if (vals.length > 1 && vals.length < 60) out.options.push({group: T(sel.getAttribute('aria-label') || sel.name) || '옵션', values: vals.map(name => ({name, extraPrice: 0, stock: null}))}) })
    if (out.options.length) out.notes.push('옵션은 화면에 보이는 것만 읽었어요. 빠진 옵션·추가금이 없는지 확인해 주세요.')
  }
  out.optionNames = uniq(out.options.flatMap(o => o.values.map(v => v.name))).slice(0, 60)

  /* 분류·브랜드·판매자 */
  const crumbs = lds.find(x => /BreadcrumbList/.test(String(x['@type'])))
  out.category = sp && sp.category && sp.category.wholeCategoryName ? String(sp.category.wholeCategoryName).split('>').map(T).filter(Boolean)
    : crumbs ? (crumbs.itemListElement || []).map(x => T(x.name || (x.item && x.item.name))).filter(n => n && !/홈$/.test(n)) : []
  out.brand = T((sp && sp.naverShoppingSearchInfo && (sp.naverShoppingSearchInfo.brandName || sp.naverShoppingSearchInfo.manufacturerName)) || (ldP && ldP.brand && (ldP.brand.name || ldP.brand)) || '')
  out.seller = T((sp && sp.channel && sp.channel.channelName) || (st && st.smartStoreV2 && st.smartStoreV2.channel && st.smartStoreV2.channel.channelName) || meta('og:site_name'))

  /* 대표·추가 사진 */
  const bad = /logo|badge|icon|sprite|banner|blank|loading|placeholder|data:image/i
  const srcOf = i => abs([i.currentSrc, i.src, i.dataset.src, i.dataset.lazySrc, i.getAttribute('data-original')].find(src => src && !src.startsWith('data:')) || '')
  let gallery = []
  if (sp) {
    const pi = Array.isArray(sp.productImages) ? sp.productImages.slice().sort((a, b) => (a.imageType === 'REPRESENTATIVE' ? -1 : 0) - (b.imageType === 'REPRESENTATIVE' ? -1 : 0)).map(x => x && x.url) : []
    gallery = [sp.representativeImageUrl, sp.representImage && sp.representImage.url, ...pi, ...(Array.isArray(sp.optionalImages) ? sp.optionalImages.map(x => x && (x.url || x)) : [])]
  }
  if (ldP && ldP.image) gallery = gallery.concat(Array.isArray(ldP.image) ? ldP.image : [ldP.image]).map(x => (x && x.url) || x)
  gallery = uniq(gallery.filter(x => typeof x === 'string').map(abs))
  if (!gallery.length) gallery = uniq([abs(meta('og:image')), ...[...document.images].filter(i => i.naturalWidth >= 400 && i.getBoundingClientRect().top + scrollY < 900 && !bad.test(i.src)).map(srcOf)])
  out.images = gallery.slice(0, 8)
  if (!out.images.length) out.notes.push('대표 사진을 찾지 못했어요.')

  /* 상세 이미지(위에서 아래 순서) · 상세 글 */
  const detailSel = ['.se-main-container', '.product-detail-content', '#productDetail', '[class*="se-viewer"]', '#INTRODUCE', '[id*="INTRODUCE"]', '[class*="detail_content"]', '[class*="detail-content"]', '[class*="product_detail"]', '[class*="goods_detail"]', '#prdDetail', '.detail', '[itemprop="description"]']
  let box = null
  for (const s of detailSel) { const els = [...document.querySelectorAll(s)].filter(e => e.querySelector('img') || T(e.innerText).length > 200); if (els.length) { box = els.sort((a, b) => b.querySelectorAll('img').length - a.querySelectorAll('img').length)[0]; break } }
  const gset = new Set(out.images.map(u => u.split('?')[0]))
  let dimgs = box ? [...box.querySelectorAll('img')] : [...document.images].filter(i => i.naturalWidth >= 500 && i.getBoundingClientRect().top + scrollY > 900 && !i.closest('header, footer, nav, [class*="recommend"], [class*="carousel"], [class*="review"], [class*="banner"], [class*="related"]'))
  if (!box) out.notes.push('상세 영역을 못 찾아 큰 이미지를 대신 모았어요. 상세 이미지가 맞는지 확인해 주세요.')
  out.detailImages = []
  const dseen = new Set()
  for (const i of dimgs) { const url = srcOf(i); if (!url || bad.test(url) || dseen.has(url) || gset.has(url.split('?')[0])) continue; if ((i.naturalWidth && i.naturalWidth < 300) || (i.naturalHeight && i.naturalHeight < 120)) continue; dseen.add(url); out.detailImages.push({url, width: i.naturalWidth || null, height: i.naturalHeight || null}); if (out.detailImages.length >= 60) break }
  out.detailText = box ? T(box.innerText).slice(0, 4000) : ''
  const longOne = out.detailImages.find(d => d.height && d.width && d.height / d.width > 6)
  if (longOne) out.notes.push('상세가 아주 긴 통이미지예요(세로 ' + longOne.height + 'px). 글자는 이미지 안에 있어서 따로 읽히지 않아요.')
  if (!out.detailImages.length && !out.detailText) out.notes.push('상세 내용이 비어 있어요. 상세가 다 뜬 뒤에 다시 읽어 보세요.')

  /* 상품정보 표(필수 표기 정보 등) */
  out.specs = []
  const tables = [...document.querySelectorAll('#itemBrief table, [class*="product_info"] table, [class*="attribute"] table, [class*="spec"] table, table')].filter(t => !box || !box.contains(t))
  for (const t of tables) {
    const pairs = []
    t.querySelectorAll('tr').forEach(tr => { const cells = [...tr.querySelectorAll('th, td')].map(c => T(c.innerText)); for (let i = 0; i + 1 < cells.length; i += 2) if (cells[i] && cells[i + 1] && cells[i].length <= 30) pairs.push({label: cells[i], value: cells[i + 1].slice(0, 200)}) })
    if (pairs.length >= 2 && (t.closest('#itemBrief') || pairs.some(p => /품명|모델|제조|원산지|브랜드|상품번호|소재|인증|용량|중량|크기|치수|색상/.test(p.label)))) { out.specs = pairs.slice(0, 24); break }
  }
  out.readFrom = sp ? '화면 데이터(__PRELOADED_STATE__)' : ldP ? '구조화 데이터(JSON-LD)+화면' : '화면'
  return out
}

/* ───────── Aside repl 안에서 도는 진행자 ───────── */
const DRIVER = `
const CFG = __CFG__;
const EX = __EX__;
const say = m => console.log('@@MSG@@' + m);
const isShop = u => /coupang\\.com|smartstore\\.naver\\.com|brand\\.naver\\.com|shopping\\.naver\\.com/.test(u || '');
const keyOf = u => { try { const x = new URL(u); return x.hostname.replace(/^m\\./, '') + x.pathname.replace(/\\/$/, '') } catch (e) { return u } };
const res = {items: [], blocked: [], lists: [], skipped: []};
const tabs = (await listBrowserTabs()).filter(t => /^https?:/.test(t.url || ''));
const tid = t => String(t.targetId || t.id || '').replace(/^tab:/, '');
async function read(p) { try { return await p.evaluate(EX) } catch (e) { return {kind: 'error', error: String(e && e.message || e)} } }
async function visit(url, tab) {
  let p, opened = false;
  try {
    if (tab) { p = await attachBrowserTab(tid(tab)); }
    else { p = await openTab(url); opened = true; await sleep(3500); }
    let r = await read(p);
    if (r.kind === 'blocked' && CFG.wait > 0) {
      say((r.blocked === 'login' ? '로그인 화면' : '보안 확인 화면') + '이 떴어요. Aside 창에서 직접 풀어 주세요. ' + CFG.wait + '초까지 기다려요 → ' + url);
      for (let i = 0; i < CFG.wait / 3 && r.kind === 'blocked'; i++) { await sleep(3000); r = await read(p); }
    }
    if (r.kind === 'product') { res.items.push(r); say('읽었어요: ' + (r.name || '').slice(0, 40) + ' · 사진 ' + r.images.length + ' · 상세 이미지 ' + r.detailImages.length); }
    else if (r.kind === 'list') { res.lists.push({url: r.sourceUrl, list: r.list}); say('목록 화면: 상품 ' + r.list.length + '개 → ' + r.sourceUrl); }
    else if (r.kind === 'blocked') res.blocked.push({url: url || r.sourceUrl, reason: r.blocked});
    else res.skipped.push({url: url, reason: r.error || '읽지 못했어요'});
    return r;
  } catch (e) { res.skipped.push({url: url, reason: String(e && e.message || e)}); }
  finally { if (opened && p && !res.blocked.some(b => b.url === url)) { try { await closeTab(p) } catch (e) {} } }
}
const targets = CFG.urls.length ? CFG.urls.map(u => ({url: u, tab: tabs.find(t => keyOf(t.url) === keyOf(u))})) : tabs.filter(t => isShop(t.url)).map(t => ({url: t.url, tab: t}));
if (!targets.length) say('Aside 에 열려 있는 스마트스토어·쿠팡 탭이 없어요.');
for (const t of targets) { if ((await visit(t.url, t.tab))?.kind === 'blocked') break; }
if (CFG.listMode && !res.blocked.length) {
  const seen = new Set(res.items.map(i => keyOf(i.sourceUrl))); const queue = [];
  for (const l of res.lists) for (const it of l.list) { const k = keyOf(it.url); if (!seen.has(k)) { seen.add(k); queue.push(it.url) } }
  say('목록에서 상품 ' + queue.length + '개를 찾았어요. 앞에서부터 ' + Math.min(queue.length, CFG.max) + '개를 읽어요.');
  for (const u of queue.slice(0, CFG.max)) { if ((await visit(u, tabs.find(t => keyOf(t.url) === keyOf(u))))?.kind === 'blocked') break; await sleep(1500); }
}
console.log('@@RUNDAY@@' + JSON.stringify(res) + '@@END@@');
`

function runAside(code) {
  const line = `await (new (Object.getPrototypeOf(async function(){}).constructor)(${JSON.stringify(code)}))()`
  return new Promise((resolve, reject) => {
    const child = spawn('aside', ['repl'], {stdio: ['pipe', 'pipe', 'pipe'], shell: process.platform === 'win32'})
    let out = '', shown = 0
    const onData = d => { out += d; const msgs = [...out.matchAll(/@@MSG@@([^\n]*)/g)]; for (; shown < msgs.length; shown++) console.log('  · ' + msgs[shown][1].trim()) }
    child.stdout.on('data', onData); child.stderr.on('data', onData)
    child.on('error', e => reject(e.code === 'ENOENT' ? new Error('Aside CLI 를 찾지 못했어요. 가이드 1장의 Aside 설치를 확인하고, 터미널에서 aside --version 이 되는지 봐 주세요.') : e))
    const timer = setTimeout(() => { child.kill(); reject(new Error('Aside 가 너무 오래 걸려 멈췄어요. Aside 브라우저가 켜져 있는지 확인해 주세요.')) }, (240 + wait * 6 + max * 40) * 1000)
    child.on('close', () => {
      clearTimeout(timer)
      const m = out.match(/@@RUNDAY@@([\s\S]*?)@@END@@/)
      if (!m) {
        const tail = out.replace(/\x1b\[[0-9;]*m/g, '').trim().slice(-400)
        // Codex 같은 AI 도구의 격리 실행(샌드박스) 안에서는 Aside 가 내 컴퓨터의 열쇠 보관함·브라우저에 닿지 못해요.
        if (/keychain|not reachable|cdp-sign|sign daemon/i.test(tail)) return reject(new Error('Aside 브라우저에 연결하지 못했어요. 이 명령이 격리 실행(샌드박스) 안에서 돌았을 가능성이 커요.\n  · Codex 라면: 이 명령을 샌드박스 밖에서 실행하도록 사용자에게 허락을 구한 뒤 다시 실행하세요.\n  · 또는 사용자가 명령 창(터미널)에서 이 폴더로 와서 같은 명령을 직접 실행해도 돼요. 결과는 imports/latest.json 에 생겨요.\n  · Aside 브라우저가 꺼져 있어도 같은 오류가 나요. 켜져 있는지 먼저 보세요.\n' + tail))
        return reject(new Error('Aside 에서 결과를 받지 못했어요. Aside 브라우저가 켜져 있고 로그인돼 있는지(aside account status) 확인해 주세요.\n' + tail))
      }
      try { resolve(JSON.parse(m[1])) } catch (e) { reject(e) }
    })
    child.stdin.write(line + '\nexit\n'); child.stdin.end()
  })
}

const EXT = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif'}
async function download(url, referer, fileBase) {
  const r = await fetch(url, {headers: {'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36', referer, accept: 'image/avif,image/webp,image/*,*/*'}, signal: AbortSignal.timeout(40000)})
  if (!r.ok) throw new Error('HTTP ' + r.status)
  const type = (r.headers.get('content-type') || '').split(';')[0].trim()
  if (!type.startsWith('image/')) throw new Error('이미지가 아니에요(' + type + ')')
  const buf = Buffer.from(await r.arrayBuffer())
  if (buf.length > 20 * 1024 * 1024) throw new Error('20MB 초과')
  const file = fileBase + '.' + (EXT[type] || (url.split('?')[0].match(/\.(jpe?g|png|webp|gif|avif)$/i) || [, 'jpg'])[1].toLowerCase().replace('jpeg', 'jpg'))
  await writeFile(file, buf)
  return {file, bytes: buf.length}
}

try {
  console.log(listMode ? '스토어 목록에서 상품을 모아 읽어요…' : urls.length ? `주소 ${urls.length}개를 읽어요…` : 'Aside 에 열려 있는 판매처 탭을 읽어요…')
  const res = await runAside(DRIVER.replace('__CFG__', () => JSON.stringify({urls, listMode, max, wait})).replace('__EX__', () => EXTRACT.toString()))
  const now = new Date(), pad = n => String(n).padStart(2, '0')
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  const dir = path.join(outRoot, stamp)
  await mkdir(dir, {recursive: true})
  const items = []
  for (const [n, raw] of res.items.entries()) {
    const {kind, pageTitle, ...it} = raw
    it.importKey = `${it.platform}-${it.sourceId || n + 1}`
    const sub = path.join(dir, it.importKey); await mkdir(sub, {recursive: true})
    it.images = it.images.map(url => ({url})); it.files = sub
    if (!noImages) {
      for (const [i, im] of it.images.entries()) { try { Object.assign(im, await download(im.url, it.sourceUrl, path.join(sub, 'main-' + (i + 1)))) } catch (e) { it.notes.push(`대표 사진 ${i + 1}번을 내려받지 못했어요(${e.message}).`) } }
      for (const [i, im] of it.detailImages.entries()) { try { Object.assign(im, await download(im.url, it.sourceUrl, path.join(sub, 'detail-' + pad(i + 1)))) } catch (e) { it.notes.push(`상세 이미지 ${i + 1}번을 내려받지 못했어요(${e.message}).`) } }
    }
    items.push(it)
  }
  const howBlocked = {captcha: 'Aside 브라우저에서 이 주소를 직접 열어 보안 확인을 풀고, 상품이 보이는 상태로 둔 뒤 주소 없이 다시 실행해요.', login: 'Aside 브라우저에서 직접 로그인한 뒤(비밀번호는 내가 입력), 상품 페이지를 열어 둔 채 다시 실행해요.'}
  const result = {kit: 'runday-import/1', collectedAt: now.toISOString(), folder: dir, items, blocked: res.blocked.map(b => ({...b, how: howBlocked[b.reason] || ''})), lists: listMode ? [] : res.lists, skipped: res.skipped}
  await writeFile(path.join(dir, 'products.json'), JSON.stringify(result, null, 2))
  await writeFile(path.join(outRoot, 'latest.json'), JSON.stringify(result, null, 2))

  console.log(`\n읽은 상품 ${items.length}개 → ${path.join(dir, 'products.json')} (같은 내용: ${path.join(outRoot, 'latest.json')})`)
  if (items.length) console.table(items.map(i => ({이름: i.name.slice(0, 28), 정가: i.price, 할인가: i.salePrice, 품절: i.soldOut ? '예' : '', 옵션: i.optionNames.length, 사진: i.images.length, 상세이미지: i.detailImages.length, 상품정보표: i.specs.length, 확인할점: i.notes.length})))
  for (const i of items) for (const n of i.notes) console.log(`  ⚠ ${i.name.slice(0, 24)} — ${n}`)
  for (const b of result.blocked) console.log(`  ⛔ ${b.url}\n     ${b.how}`)
  for (const s of result.skipped) console.log(`  ✖ ${s.url} — ${s.reason}`)
  if (!listMode) for (const l of res.lists) console.log(`  ☰ 목록 화면이에요(상품 ${l.list.length}개): ${l.url}\n     여기 상품을 모두 읽으려면 --list 를 붙여 다시 실행해요.`)
  if (!items.length) { console.log('\n읽은 상품이 없어요. Aside 브라우저에 내 상품 페이지를 열어 둔 뒤 다시 실행해 주세요.'); process.exitCode = 2 }
} catch (e) {
  console.error('가져오기를 끝내지 못했어요: ' + e.message)
  process.exitCode = 1
}
