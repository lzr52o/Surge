// iios.Club：抓 /user/info 加密响应（一次性诊断用）
// 用法：Surge 里手动加一条脚本，类型 http-response，
// 匹配 ^https://www\.iios\.club/api/user/info，
// 然后在浏览器里打开一次 iios.club 的个人中心/积分页。
// 抓到后会弹通知，再运行查看脚本看内容。
const body = ($response && $response.body) || '';
const headers = ($response && $response.headers) || {};
const sig = headers['x-signature'] || headers['X-Signature'] || '';
const reqHeaders = ($request && $request.headers) || {};
const ts = reqHeaders['X-Timestamp'] || reqHeaders['x-timestamp'] || '';
$persistentStore.write(body, 'iios.club.resp_body');
$persistentStore.write(sig, 'iios.club.resp_sig');
$persistentStore.write(ts, 'iios.club.resp_ts');
$persistentStore.write($request.url || '', 'iios.club.resp_url');
$notification.post('iios.Club', '已抓到积分接口响应', '运行查看脚本看内容');
$done({});
