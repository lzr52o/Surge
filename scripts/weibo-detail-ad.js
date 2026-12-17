// 微博详情页底部横幅广告清理：递归删除广告卡片/推广/相关推荐组，保留正文与评论
(function () {
  var body = $response.body;
  if (!body) { $done({}); return; }
  var data;
  try { data = JSON.parse(body); } catch (e) { $done({}); return; }

  function isAdItem(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return false;
    if (o.is_ad_card == 1 || o.is_ad == 1 || o.is_ad === true) return true;
    if (o.ad_object) return true;
    if (o.mblogtype == 1) return true;
    if (o.promotion && typeof o.promotion === 'object') return true;
    if (o.action_log && /adid/i.test(String(o.action_log))) return true;
    var title = String(o.title || o.name || o.label || o.card_title || '');
    if (title === '广告' || title.indexOf('相关推荐') >= 0) return true;
    var idStr = String(o.itemid || o.item_id || o.card_id || '');
    if (/(^|[_-])ad([_-]|$)/i.test(idStr)) return true;
    if (o.card_type && /ad/i.test(String(o.card_type))) return true;
    if (o.mblog && isAdItem(o.mblog)) return true;
    if (o.status && isAdItem(o.status)) return true;
    if (o.data && typeof o.data === 'object' && !Array.isArray(o.data) && isAdItem(o.data)) return true;
    var scheme = String(o.scheme || o.url || o.link || '');
    if (/promotion|advert/i.test(scheme)) return true;
    return false;
  }

  var dropKeys = { ads: 1, ad_cards: 1, ad_list: 1, banner_ad: 1, advertise: 1, ad_info: 1, ad_data: 1, trend: 1, related: 1, recommend: 1, banner: 1 };

  function clean(node) {
    if (Array.isArray(node)) {
      var out = [];
      for (var i = 0; i < node.length; i++) {
        var item = node[i];
        if (isAdItem(item)) continue;
        out.push(clean(item));
      }
      return out;
    }
    if (node && typeof node === 'object') {
      var res = {};
      for (var k in node) {
        if (!Object.prototype.hasOwnProperty.call(node, k)) continue;
        if (dropKeys[k]) continue;
        if (isAdItem(node[k])) continue;
        res[k] = clean(node[k]);
      }
      return res;
    }
    return node;
  }

  $done({ body: JSON.stringify(clean(data)) });
})();
