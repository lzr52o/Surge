// 网络看板：直连/落地 IP、位置、运营商、策略、局域网、IPv6 一卡看全
const arg = {};
try { String($argument || '').split('&').forEach(kv => { const i = kv.indexOf('='); if (i > 0) arg[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); }); } catch (e) {}
const POLICY = arg.POLICY || '全球加速';
const ICON = arg.ICON || 'wifi';
const ICON_COLOR = arg['ICON-COLOR'] || '#5A9AF9';

let finished = false;
function done(title, content, icon, color) {
  if (finished) return; finished = true;
  $done({ title, content, icon: icon || ICON, 'icon-color': color || ICON_COLOR });
}
setTimeout(() => done('网络看板', '查询超时，请下拉刷新重试', 'wifi.exclamationmark', '#CB1B45'), 9000);

function get(opts) {
  return new Promise(resolve => {
    try {
      $httpClient.get(opts, (err, resp, data) => {
        if (err || !data) return resolve(null);
        try { resolve(JSON.parse(data)); } catch (e) { resolve(null); }
      });
    } catch (e) { resolve(null); }
  });
}
function flag(cc) {
  if (!cc || cc.length !== 2) return '🌐';
  if (cc.toUpperCase() === 'TW') cc = 'CN';
  return String.fromCodePoint(...cc.toUpperCase().split('').map(c => 127397 + c.charCodeAt()));
}
function pad(s) { return s; }

(async () => {
  const ssid = (typeof $network !== 'undefined' && $network.wifi && $network.wifi.ssid) || null;
  const v4 = (typeof $network !== 'undefined' && $network.v4) || {};
  const v6 = (typeof $network !== 'undefined' && $network.v6) || {};

  const [cn, land] = await Promise.all([
    get({ url: 'https://forge.speedtest.cn/api/location/info', policy: 'DIRECT', headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15' } }),
    get({ url: 'http://ip-api.com/json?lang=zh-CN', policy: POLICY }),
  ]);

  const lines = [];
  if (cn && cn.ip) {
    const loc = [cn.province, cn.city, cn.distinct].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(' ');
    lines.push(`🇨🇳 直连　${cn.ip}`);
    lines.push(`　　　　${loc || '国内'}${(cn.isp || cn.operator) ? ' · ' + (cn.isp || cn.operator) : ''}`);
  } else {
    lines.push('🇨🇳 直连　查询失败');
  }
  if (land && land.query) {
    const loc = [land.country, land.regionName, land.city].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(' ');
    lines.push(`🌍 落地　${land.query}`);
    lines.push(`　　　　${flag(land.countryCode)} ${loc}${land.isp ? ' · ' + land.isp : ''}`);
  } else {
    lines.push('🌍 落地　查询失败');
  }
  lines.push(`📡 策略　${POLICY}`);
  if (v4.primaryAddress) {
    lines.push(`🏠 局域网 ${v4.primaryAddress}${v4.primaryRouter ? ' · 网关 ' + v4.primaryRouter : ''}`);
  }
  if (v6.primaryAddress) {
    lines.push(`🔢 IPv6　${v6.primaryAddress}`);
  }
  const now = new Date();
  const t = [now.getHours(), now.getMinutes(), now.getSeconds()].map(n => String(n).padStart(2, '0')).join(':');
  lines.push(`🕐 更新　${t}`);

  done(ssid ? `📶 ${ssid}` : '📱 蜂窝数据', lines.join('\n'), ssid ? ICON : 'antenna.radiowaves.left.and.right');
})();
