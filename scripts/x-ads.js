// X客户端去广告:过滤时间线推广条目
(function(){
  try{
    var body=$response.body;
    if(!body) return $done({});
    var obj=JSON.parse(body);
    var removed=0;
    function isAd(e){
      if(!e||typeof e!=="object") return false;
      var id=e.entryId||"";
      if(/(^|-)promoted(-|$)/.test(id)) return true;
      var c=e.content||{};
      if(c.promotedMetadata) return true;
      var ic=c.itemContent||{};
      if(ic.promotedMetadata) return true;
      var tr=ic.tweet_results&&ic.tweet_results.result;
      if(tr&&tr.promotedMetadata) return true;
      return false;
    }
    function walk(o){
      if(!o||typeof o!=="object") return;
      if(Array.isArray(o)){
        for(var i=o.length-1;i>=0;i--){
          if(isAd(o[i])){o.splice(i,1);removed++;}
          else walk(o[i]);
        }
      }else{
        for(var k in o) walk(o[k]);
      }
    }
    walk(obj);
    if(removed>0) return $done({body:JSON.stringify(obj)});
    return $done({});
  }catch(e){ return $done({}); }
})();
