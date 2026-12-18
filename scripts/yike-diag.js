// 一刻相册弹窗接口诊断：只报路径，不改响应
(function () {
  try {
    var url = ($request && $request.url) || '';
    var path = url.split('?')[0];
    var key = 'yike_diag_seen';
    var seen = {};
    try { seen = JSON.parse($persistentStore.read(key) || '{}'); } catch (e) { seen = {}; }
    var now = Date.now();
    if (!seen[path] || now - seen[path] > 600000) {
      seen[path] = now;
      $persistentStore.write(JSON.stringify(seen), key);
      $notification.post('一刻相册接口诊断', '', path);
    }
  } catch (e) {}
  $done({});
})();
