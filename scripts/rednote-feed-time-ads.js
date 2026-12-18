// 小红书 Feed 时间＋首页去广告（合并版，一个脚本同时生效）
// 时间逻辑：meichiny/rednote-feed-time 原样保留
// 首页去广告：fmz200/wool_scripts Scripts/xiaohongshu/xiaohongshu.js /v6/homefeed 段，判断条件原样保留
// 2026-12-08 加：首页只留图文，视频笔记整个滤掉（note.type=video / video_info_v2 两个标记都认）
// 2026-12-08 加：模块参数开关「显示视频」，0=只留图文（默认），1=显示视频；改开关不用更新模块，下次刷首页就生效
// 开关取值：Surge 模块参数经 $argument 传进脚本
// 顺序：先过滤广告和视频，再给剩下的笔记加时间前缀
// 只处理首页 homefeed；开屏、搜索、关注页不在这个脚本里
// 注意：旧的「小红书去广告」和旧的「小红书 Feed 时间」都要关掉，只开这一个，否则 Surge 一个请求只跑第一个脚本

let body = $response.body;
if (!body) $done({});

let obj;
try {
  obj = JSON.parse(body);
} catch {
  $done({ body });
}



const now = new Date();
const thisYear = now.getFullYear();

function decodeTimestamp(noteId) {
  const hex = noteId.slice(0, 8);
  return new Date(parseInt(hex, 16) * 1000);
}

function formatPrefix(d) {
  const pad = (n) => String(n).padStart(2, '0');
  if (d.getFullYear() === thisYear) {
    return `(${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}) `;
  }
  return `(${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}) `;
}

function hasPrefix(str) {
  return /^\(\d{2}-\d{2} \d{2}:\d{2}\) /.test(str) || /^\(\d{4}-\d{2}-\d{2}\) /.test(str);
}

function isVideoNote(item) {
  if (item?.type === 'video') return true; // 视频笔记
  if (item?.note?.type === 'video') return true;
  if (item?.video_info_v2) return true; // 视频笔记带 video_info_v2，图文没有
  if (item?.note?.video_info_v2) return true;
  return false;
}

function isHomefeedAd(item) {
  if (item?.model_type === 'live_v2') return true; // 信息流-直播
  if (item?.hasOwnProperty('ads_info')) return true; // 信息流-赞助
  if (item?.hasOwnProperty('card_icon')) return true; // 信息流-带货
  if (item?.note_attributes?.includes('goods')) return true; // 信息流-商品
  return false;
}

function processItem(item) {
  if (item?.model_type !== 'note') return;
  if (!item?.id || !/^[a-f0-9]{24}$/i.test(item.id)) return;

  try {
    const d = decodeTimestamp(item.id);
    if (isNaN(d.getTime())) return;

    const prefix = formatPrefix(d);

    for (const field of ['display_title', 'title', 'name']) {
      if (item[field] && !hasPrefix(item[field])) {
        item[field] = prefix + item[field];
      }
    }
  } catch {
    // skip
  }
}

const showVideo = String(typeof $argument !== 'undefined' && $argument ? $argument['显示视频'] : '0') === '1';

function filterData(data) {
  const kept = [];
  const seen = new Set();
  for (const item of data) {
    if (isHomefeedAd(item)) continue;
    if (!showVideo && isVideoNote(item)) continue;
    const id = item?.id || item?.note?.id;
    if (id) {
      if (seen.has(id)) continue;
      seen.add(id);
    }
    if (item?.related_ques) delete item.related_ques;
    kept.push(item);
  }
  return kept;
}

function finish() {
  for (const item of obj.data) processItem(item);
  $done({ body: JSON.stringify(obj) });
}

if (Array.isArray(obj?.data)) {
  obj.data = filterData(obj.data);
  // 只留图文时一页常剩几条，瀑布流填不满：同请求把 num 放大再拉一次补齐，失败就用原来的
  if (!showVideo && obj.data.length < 10 && typeof $httpClient !== 'undefined' && $request?.url) {
    const url = String($request.url).replace(/([?&]num=)\d+/, '$150');
    const headers = Object.assign({}, $request.headers || {});
    delete headers['Content-Length'];
    delete headers['content-length'];
    $httpClient.get({ url, headers }, (err, resp, data) => {
      try {
        if (!err && data) {
          const more = JSON.parse(data);
          if (Array.isArray(more?.data) && more.data.length) {
            const merged = filterData(more.data);
            if (merged.length > obj.data.length) obj.data = merged;
          }
        }
      } catch (e) {}
      finish();
    });
  } else {
    finish();
  }
} else {
  $done({ body });
}
