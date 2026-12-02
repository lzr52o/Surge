// Echo微博助手 保存菜单测试版
(function () {
  var body = $response.body;
  try {
    var data = JSON.parse(body);
    var added = 0;
    function walk(node) {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node.custom_action_list) && node.custom_action_list.length) {
        var list = node.custom_action_list;
        if (!list.some(function (i) { return i && i.type === 'mblog_menus_save_all_originals'; })) {
          var base = list.find(function (i) { return i && i.type === 'mblog_menus_copy_url'; }) || list[0];
          var item = JSON.parse(JSON.stringify(base));
          item.type = 'mblog_menus_save_all_originals';
          if ('title' in item) item.title = '保存所有原图';
          if ('name' in item) item.name = '保存所有原图';
          if ('text' in item) item.text = '保存所有原图';
          if (!('title' in item) && !('name' in item) && !('text' in item)) item.title = '保存所有原图';
          list.unshift(item);
          added++;
        }
      }
      Object.keys(node).forEach(function (k) { walk(node[k]); });
    }
    walk(data);
    if (added) body = JSON.stringify(data);
  } catch (e) {}
  $done({ body: body });
})();
