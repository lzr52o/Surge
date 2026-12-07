// iios.Club：查看抓到的 /user/info 加密响应（一次性诊断用）
// 用法：抓取脚本弹通知后，手动运行本脚本，
// 控制台里会打出响应体、x-signature、时间戳，截图发给助手。
const body = $persistentStore.read('iios.club.resp_body') || '（空）';
const sig = $persistentStore.read('iios.club.resp_sig') || '（空）';
const ts = $persistentStore.read('iios.club.resp_ts') || '（空）';
const url = $persistentStore.read('iios.club.resp_url') || '（空）';
console.log('请求：' + url);
console.log('X-Timestamp：' + ts);
console.log('x-signature：' + sig);
console.log('响应体：' + body);
$notification.post('iios.Club', '响应内容在控制台', '截图发我');
$done({});
