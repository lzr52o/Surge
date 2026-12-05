let body = $response.body || '';
try {
  const obj = JSON.parse(body);
  const clean = (v) => {
    if (Array.isArray(v)) return v.forEach(clean);
    if (v && typeof v === 'object') {
      if ('advertisement_num' in v) v.advertisement_num = 0;
      if ('advertisement_info' in v) v.advertisement_info = [];
      if ('ad_info' in v) v.ad_info = [];
      Object.values(v).forEach(clean);
    }
  };
  clean(obj);
  body = JSON.stringify(obj);
} catch (e) {
  body = body.replace(/"advertisement_num":\d+/g, '"advertisement_num":0');
}
$done({ body });
