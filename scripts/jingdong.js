let body = $response.body || '';
try {
  const obj = JSON.parse(body);
  const clean = (v) => {
    if (Array.isArray(v)) {
      for (let i = v.length - 1; i >= 0; i--) {
        const item = v[i];
        if (item && typeof item === 'object' && (item.advertisement || item.isAd || item.adInfo)) v.splice(i, 1);
        else clean(item);
      }
      return;
    }
    if (v && typeof v === 'object') {
      ['advertisement','advertisements','adInfo','ads','splash','popUp','popup'].forEach(k => { if (k in v) v[k] = Array.isArray(v[k]) ? [] : null; });
      Object.values(v).forEach(clean);
    }
  };
  clean(obj);
  body = JSON.stringify(obj);
} catch (e) {}
$done({ body });
