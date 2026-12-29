// 网络看板：原 5 张看板 + 节点信息 + 订阅信息合成一张
// 直连/落地 IP 与位置运营商、当前节点、策略链、局域网、IPv6、
// 接口流量/速度/最大速度、订阅流量与到期，一卡看全。
// 除国旗外不用表情；英文地名/运营商译中文。STYLE=1 精简对齐版 STYLE=2 分段版
const arg = {};
try { String($argument || '').split('&').forEach(kv => { const i = kv.indexOf('='); if (i > 0) arg[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); }); } catch (e) {}
const POLICY = arg.POLICY || '全球加速';
const STYLE = String(arg.STYLE || '2');
const ISP_OVERRIDE = (arg.ISP && arg.ISP !== 'auto' ? arg.ISP : ''); // 手动指定直连运营商（IP段登记与实际宽带不一致时用）

let finished = false;
function done(title, content, icon, color) {
  if (finished) return; finished = true;
  $done({ title, content, icon: icon || 'wifi', 'icon-color': color || '#5A9AF9' });
}
setTimeout(() => done('网络看板', '查询超时，点右上角刷新重试', 'wifi.exclamationmark', '#CB1B45'), 12000);

function get(url, policy, raw, ua, timeoutSec) {
  return new Promise(resolve => {
    let settled = false;
    const finish = v => { if (!settled) { settled = true; resolve(v); } };
    setTimeout(() => finish(null), (timeoutSec || 3.5) * 1000);
    try {
      $httpClient.get({ url, policy, timeout: timeoutSec || 3.5, headers: { 'User-Agent': ua || 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15' } }, (err, resp, data) => {
        if (err || !data || (resp && resp.status >= 400)) return finish(null);
        if (raw) return finish(data);
        try { finish(JSON.parse(data)); } catch (e) { finish(null); }
      });
    } catch (e) { finish(null); }
  });
}
function httpAPI(path) {
  return new Promise(resolve => {
    let settled = false;
    const finish = v => { if (!settled) { settled = true; resolve(v); } };
    setTimeout(() => finish(null), 3000);
    try { $httpAPI('GET', path, null, v => finish(v)); } catch (e) { finish(null); }
  });
}

// 英文地名/运营商汉化
const ZH = {
  'Singapore': '新加坡', 'Central Singapore': '新加坡中区', 'China': '中国', 'Hong Kong': '香港',
  'Taiwan': '台湾', 'Japan': '日本', 'United States': '美国', 'South Korea': '韩国', 'Korea': '韩国',
  'United Kingdom': '英国', 'Germany': '德国', 'France': '法国', 'Canada': '加拿大', 'Australia': '澳大利亚',
  'Netherlands': '荷兰', 'Russia': '俄罗斯', 'India': '印度', 'Thailand': '泰国', 'Vietnam': '越南',
  'Malaysia': '马来西亚', 'Philippines': '菲律宾', 'Indonesia': '印度尼西亚', 'Tokyo': '东京', 'Osaka': '大阪',
  'Los Angeles': '洛杉矶', 'San Jose': '圣何塞', 'Seattle': '西雅图', 'New York': '纽约', 'London': '伦敦',
  'Frankfurt': '法兰克福', 'Sydney': '悉尼', 'Toronto': '多伦多', 'Shandong': '山东', 'Dongying': '东营',
  'Amazon.com, Inc.': '亚马逊', 'Amazon': '亚马逊', 'Google LLC': '谷歌', 'Google': '谷歌',
  'Microsoft Corporation': '微软', 'Microsoft': '微软', 'Cloudflare, Inc.': 'Cloudflare', 'Cloudflare': 'Cloudflare',
  'China Unicom': '中国联通', 'China Telecom': '中国电信', 'China Mobile': '中国移动',
  'CHINA UNICOM China169 Backbone': '中国联通', 'CNC Group CHINA169 Shandong Province Network': '中国联通',
  'fdcservers.net': 'FDCservers', 'FDCSERVERS': 'FDCservers', 'FDCservers.net': 'FDCservers',
};
function zh(s) { return ZH[s] || s; }
function zhPlace(parts) {
  return parts.filter(Boolean).map(zh).filter((v, i, a) => a.indexOf(v) === i).join(' ');
}

function fromIpip(j) {
  if (!j || !j.data || !j.data.ip) return null;
  const loc = j.data.location || [];
  return { ip: j.data.ip, place: zhPlace(loc.slice(0, 3)), isp: zh(loc[4] || ''), country: loc[0] || '' };
}
function fromBili(j) {
  if (!j || !j.data || !j.data.addr) return null;
  const d = j.data;
  return { ip: d.addr, place: zhPlace([d.country, d.province, d.city]), isp: zh(d.isp || ''), country: d.country || '' };
}
function fromIpSb(j) {
  if (!j || !j.ip) return null;
  return { ip: j.ip, place: zhPlace([j.country, j.region, j.city]), isp: zh(j.isp || j.organization || ''), country: zh(j.country || ''), cc: j.country_code || '' };
}
async function query(policy, isDirect) {
  const main = fromIpip(await get('https://myip.ipip.net/json', policy));
  if (main) return main;
  return isDirect
    ? fromBili(await get('https://api.live.bilibili.com/ip_service/v1/ip_service/get_ip_addr', policy))
    : fromIpSb(await get('https://api-ipv4.ip.sb/geoip', policy));
}

const FLAGS = { '中国': '🇨🇳', '新加坡': '🇸🇬', '香港': '🇭🇰', '台湾': '🇨🇳', '日本': '🇯🇵', '美国': '🇺🇸', '韩国': '🇰🇷', '英国': '🇬🇧', '德国': '🇩🇪', '法国': '🇫🇷', '加拿大': '🇨🇦', '澳大利亚': '🇦🇺', '荷兰': '🇳🇱', '俄罗斯': '🇷🇺', '印度': '🇮🇳', '泰国': '🇹🇭', '越南': '🇻🇳', '马来西亚': '🇲🇾', '菲律宾': '🇵🇭', '印度尼西亚': '🇮🇩' };
function flag(info) {
  if (!info) return '';
  if (FLAGS[info.country]) return FLAGS[info.country] + ' ';
  if (info.cc && info.cc.length === 2) {
    let cc = info.cc.toUpperCase(); if (cc === 'TW') cc = 'CN';
    return String.fromCodePoint(...cc.split('').map(c => 127397 + c.charCodeAt())) + ' ';
  }
  return '';
}


// 节点名缩短显示：去掉 |BGP|流媒体 等后缀，只留地区+编号
function shortNode(name) { return String(name || '').split('|')[0].trim(); }
// 显示宽度：中文/全角=2，国旗一对=2，其余=1。面板正文一行约容 38，按 36 留余量
function dispWidth(str) {
  let w = 0, ri = 0;
  for (const ch of String(str)) {
    const c = ch.codePointAt(0);
    if (c >= 0x1F1E6 && c <= 0x1F1FF) { ri++; continue; }
    w += (c >= 0x1100 && (c <= 0x115F || c >= 0x2E80)) ? 2 : 1;
  }
  return w + Math.ceil(ri / 2) * 2;
}
// 超宽行手动折行，续行带同样缩进，保证折下来的字与上行对齐，不贴最左边
function wrapLine(line, max) {
  if (dispWidth(line) <= max) return [line];
  const indent = line.startsWith('　') ? '　' : '';
  const out = [];
  let rest = line;
  while (dispWidth(rest) > max) {
    let cut = 0, w = 0, lastBreak = -1;
    const chars = [...rest];
    for (let i = 0; i < chars.length; i++) {
      const cw = dispWidth(chars[i]);
      if (w + cw > max) break;
      w += cw; cut = i + 1;
      if (' ·→/'.includes(chars[i]) && i > 4) lastBreak = i + 1;
    }
    if (lastBreak > 4 && dispWidth(chars.slice(0, lastBreak).join('')) >= max - 10) cut = lastBreak;
    out.push(chars.slice(0, cut).join('').replace(/\s+$/, ''));
    rest = indent + chars.slice(cut).join('').replace(/^\s+/, '');
  }
  out.push(rest);
  return out;
}

function fmtFlow(n) {
  if (n == null) return '-';
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return (i === 0 ? n : n.toFixed(2)) + ' ' + u[i];
}

// 策略链：全球加速 → 狮城节点 → 当前节点名
async function policyChain() {
  const chain = [POLICY];
  let cur = POLICY;
  for (let i = 0; i < 4; i++) {
    const r = await httpAPI('/v1/policy_groups/select?group_name=' + encodeURIComponent(cur));
    if (!r || !r.policy || r.policy === cur) break;
    chain.push(r.policy);
    cur = r.policy;
  }
  return chain;
}
// 订阅信息：从订阅内容里的 SubscribeInfo 行解析（原静态看板的数据来源）
async function subscription() {
  const ext = await httpAPI('/v1/external_resources');
  const pg = ext && (ext.defines || []).find(d => d.type === 'policy-group');
  if (!pg || !pg.path) return null;
  let body = await get(pg.path, POLICY, true, 'Surge/6.1.1', 5);
  if (!body) body = await get(pg.path, 'DIRECT', true, 'Surge/6.1.1', 7);
  if (!body) {
    try { const c = $persistentStore.read('network-panel-sub'); if (c) return JSON.parse(c); } catch (e) {}
    return null;
  }
  const m = String(body).match(/SubscribeInfo\s*=\s*title=([^,]+),\s*content=([^\n]+)/);
  if (!m) {
    try { const c = $persistentStore.read('network-panel-sub'); if (c) return JSON.parse(c); } catch (e) {}
    return null;
  }
  const fields = {};
  m[2].replace(/\\n/g, '\n').split('\n').forEach(line => {
    const kv = line.split(/[：:]/);
    if (kv.length >= 2) fields[kv[0].trim()] = kv.slice(1).join(':').trim().replace(/,\s*style=.*$/, '');
  });
  const result = { title: m[1].trim(), fields };
  try { $persistentStore.write(JSON.stringify(result), 'network-panel-sub'); } catch (e) {}
  return result;
}

(async () => {
  const ssid = (typeof $network !== 'undefined' && $network.wifi && $network.wifi.ssid) || null;
  const v4 = (typeof $network !== 'undefined' && $network.v4) || {};
  const v6 = (typeof $network !== 'undefined' && $network.v6) || {};

  const [cn, land, traffic, chain, sub, landV6] = await Promise.all([
    query('DIRECT', true),
    query(POLICY, false),
    httpAPI('/v1/traffic'),
    policyChain(),
    subscription(),
    get('https://api.ip.sb/geoip', POLICY).then(j => (j && j.ip && j.ip.includes(':')) ? j.ip : null),
  ]);

  if (cn && ISP_OVERRIDE) cn.isp = ISP_OVERRIDE;
  const now = new Date();
  const t = [now.getHours(), now.getMinutes(), now.getSeconds()].map(n => String(n).padStart(2, '0')).join(':');
  const node = chain.length > 1 ? chain[chain.length - 1] : '';
  const ifaces = (traffic && traffic.interface) || {};
  const IFACE_ZH = { lo0: '回环', en0: '无线/有线', pdp_ip0: '蜂窝' };
  const ifaceKeys = Object.keys(ifaces).sort((a, b) => (a === 'en0' ? -1 : b === 'en0' ? 1 : a === 'lo0' ? 1 : -1));

  const lines = [];
  const subName = sub ? sub.title.replace(/订阅信息$/, '') : '';
  const subParts = sub ? ['上传流量', '下载流量', '剩余流量', '套餐流量'].filter(k => sub.fields[k]).map(k => k.replace('流量', '') + ' ' + sub.fields[k]) : [];
  if (STYLE === '1') {
    // 版1 精简对齐：标签：值，空行分段，无分隔线
    const row = (label, value) => lines.push(label + '　'.repeat(label === 'IPv6' ? 2 : Math.max(0, 4 - label.length)) + '：' + value);
    row('直连', cn ? flag(cn) + cn.ip : '查询失败');
    if (cn) row('位置', cn.place + (cn.isp ? ' · ' + cn.isp : ''));
    if (v4.primaryAddress) row('局域网', v4.primaryAddress);
    if (v4.primaryRouter) row('路由器', v4.primaryRouter);
    if (v6.primaryAddress) row('IPv6', v6.primaryAddress);
    lines.push('');
    row('落地', land ? flag(land) + land.ip : '查询失败');
    if (land) row('位置', land.place + (land.isp ? ' · ' + land.isp : ''));
    if (landV6 && landV6 !== v6.primaryAddress) row('IPv6', landV6);
    if (node) row('节点', shortNode(node));
    row('策略', chain.map((c, i) => i === chain.length - 1 ? shortNode(c) : c).join(' → '));
    ifaceKeys.forEach(k => {
      const it = ifaces[k], name = k === 'en0' ? '无线' : (IFACE_ZH[k] || k);
      lines.push('');
      row(name + '流量', '↑' + fmtFlow(it.out) + ' ↓' + fmtFlow(it.in));
      row(name + '速度', '↑' + fmtFlow(it.outCurrentSpeed) + '/s ↓' + fmtFlow(it.inCurrentSpeed) + '/s');
      row('最大速度', '↑' + fmtFlow(it.outMaxSpeed) + '/s ↓' + fmtFlow(it.inMaxSpeed) + '/s');
    });
    lines.push('');
    if (sub) {
      if (subParts.length) row('订阅', subName + ' ' + subParts.join(' · '));
      if (sub.fields['到期时间']) row('到期', sub.fields['到期时间']);
    } else row('订阅', '查询失败');
    lines.push('');
    row('更新', t);
  } else {
    // 版2 分段：箭头标题最左，正文缩进与标题文字对齐，中文标签加冒号
    const kv = (label, value) => lines.push('　' + label + '：' + value);
    lines.push('▸ 直连');
    if (cn) {
      kv('直连IP', cn.ip);
      kv('位置', flag(cn) + cn.place);
      if (cn.isp) kv('运营商', cn.isp);
    } else kv('直连IP', '查询失败');
    if (v4.primaryAddress) kv('设备IP', v4.primaryAddress);
    if (v4.primaryRouter) kv('路由器IP', v4.primaryRouter);
    if (v6.primaryAddress) kv('IPv6', v6.primaryAddress);
    lines.push('');
    lines.push('▸ 落地');
    if (land) {
      kv('落地IP', land.ip);
      kv('位置', flag(land) + land.place);
      if (land.isp) kv('运营商', land.isp);
    } else kv('落地IP', '查询失败');
    if (landV6 && landV6 !== v6.primaryAddress) kv('IPv6', landV6);
    if (node) kv('节点', shortNode(node));
    kv('策略', chain.slice(0, -1).join(' → '));
    ifaceKeys.forEach(k => {
      const it = ifaces[k];
      lines.push('');
      lines.push('▸ ' + (IFACE_ZH[k] || k));
      kv('流量', '↑' + fmtFlow(it.out) + ' ↓' + fmtFlow(it.in));
      kv('速度', '↑' + fmtFlow(it.outCurrentSpeed) + '/s ↓' + fmtFlow(it.inCurrentSpeed) + '/s');
      kv('最大', '↑' + fmtFlow(it.outMaxSpeed) + '/s ↓' + fmtFlow(it.inMaxSpeed) + '/s');
    });
    lines.push('');
    if (sub) {
      lines.push('▸ ' + subName + '订阅');
      const f = sub.fields;
      if (f['上传流量'] || f['下载流量']) lines.push('　上传：' + (f['上传流量'] || '-') + ' 下载：' + (f['下载流量'] || '-'));
      if (f['剩余流量'] || f['套餐流量']) lines.push('　剩余：' + (f['剩余流量'] || '-') + ' 套餐：' + (f['套餐流量'] || '-'));
      if (f['到期时间']) kv('到期', f['到期时间']);
    } else {
      lines.push('▸ 订阅');
      kv('状态', '查询失败');
    }
    lines.push('');
    kv('更新', t);
  }

  let title = (ssid || '蜂窝数据') + (node ? ' · ' + shortNode(node) : '');
  if (dispWidth(title) > 32 && node) { // 标题字号大，一行约容 33，超了截 Wi-Fi 名保节点名完整
    const suffix = ' · ' + shortNode(node);
    let head = ssid || '蜂窝数据';
    while (head && dispWidth(head + '…' + suffix) > 32) head = [...head].slice(0, -1).join('');
    title = head + '…' + suffix;
  }
  done(title, lines.flatMap(l => wrapLine(l, 36)).join('\n'), ssid ? 'wifi' : 'antenna.radiowaves.left.and.right');
})();
