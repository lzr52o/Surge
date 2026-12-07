// iios.club：查看本地保存的凭证状态（手动点一下运行，弹通知显示）
// 参数框写不回去，所以用这个看：只显示掩码，不显示完整凭证
(function () {
  'use strict';
  var STORE_TOKEN = 'iios.club.token';
  var STORE_CF = 'iios.club.cf_clearance';
  var STORE_UA = 'iios.club.user_agent';

  function mask(v) {
    if (!v) return '未保存';
    if (v.length <= 8) return v.slice(0, 2) + '****（共' + v.length + '位）';
    return v.slice(0, 4) + '****' + v.slice(-4) + '（共' + v.length + '位）';
  }

  function usableArg(v) {
    return v && v !== '请填写' ? v : '';
  }

  function parseArgument(s) {
    var out = {};
    if (!s) return out;
    var parts = s.split('&');
    for (var i = 0; i < parts.length; i++) {
      var kv = parts[i].split('=');
      if (kv.length === 2) out[kv[0]] = decodeURIComponent(kv[1]);
    }
    return out;
  }

  var args = parseArgument(typeof $argument !== 'undefined' ? $argument : '');
  var token = $persistentStore.read(STORE_TOKEN) || '';
  var cf = $persistentStore.read(STORE_CF) || '';
  var ua = $persistentStore.read(STORE_UA) || '';

  var lines = [];
  lines.push('本地保存：');
  lines.push('TOKEN ' + mask(token));
  lines.push('CF ' + mask(cf));
  lines.push('UA ' + (ua ? '已保存' : '未保存'));
  lines.push('参数框：TOKEN ' + (usableArg(args.TOKEN) ? '已填' : '未填') + ' / CF ' + (usableArg(args.CF_CLEARANCE) ? '已填' : '未填'));
  lines.push('签到优先用参数框填的值，没填才用本地保存的');

  $notification.post('iios.club', '凭证状态', lines.join('\n'));
  $done();
})();
