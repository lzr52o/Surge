// 微博详情页底部横幅广告清理：递归删除广告卡片/推广条目，保留正文与评论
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
    if (o.promotion && (o.promotion.adid || o.promotion.ad_id || o.promotion.type)) return true;
    if (o.action_log && /adid/i.test(String(o.action_log))) return true;
    var title = o.title || o.name || o.label || '';
    if (title === '广告') return true;
    var idStr = String(o.itemid || o.item_id || o.card_id || '');
    if (/(^|[_-])ad([_-]|$)/i.test(idStr)) return true;
    if (o.card_type && /ad/i.test(String(o.card_type))) return true;
    return false;
  }

  var dropKeys = { ads: 1, ad_cards: 1, ad_list: 1, banner_ad: 1, advertise: 1, ad_info: 1, ad_data: 1 };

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
        res[k] = clean(node[k]);
      }
      return res;
    }
    return node;
  }

  var cleaned = clean(data);
  $done({ body: JSON.stringify(cleaned) });
})();
