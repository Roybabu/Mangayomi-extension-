// MangaDass selectors and URL patterns adapted from Keiyoushi's YiiMadara source.
const mangayomiSources = [{id:817629309,name:'MangaDass (Roybabu)',lang:'en',baseUrl:'https://mangadass.com',typeSource:'single',itemType:0,isNsfw:true,version:'0.1.0',pkgPath:'manga/src/en/mangadass.js'}];
class DefaultExtension extends MProvider {
  constructor(){ super(); this.client=new Client(); }
  getHeaders(){ return {Referer:'https://mangadass.com/'}; }
  absolute(value){ const url=String(value||'').trim(); if(!url)return ''; if(url.startsWith('//'))return 'https:'+url; if(/^https?:\/\//i.test(url))return url; return 'https://mangadass.com'+(url.startsWith('/')?'':'/')+url; }
  async document(url){ const target=this.absolute(url); if(!target)throw new Error('MangaDass: missing URL'); const r=await this.client.get(target,this.getHeaders()); if(r.statusCode!==200)throw new Error('MangaDass returned HTTP '+r.statusCode); return new Document(r.body); }
  async catalog(url){ const doc=await this.document(url), list=[], seen={}; for(const e of doc.select('div.page-item, div.page-item-detail, div.home-item, div.manga-item')){ const a=e.selectFirst('h3 a'), link=this.absolute(a.attr('href')), name=(a.text||'').trim(), img=e.selectFirst('img'); if(!link||!name||seen[link])continue; seen[link]=true; list.push({name,link,imageUrl:this.absolute(img.attr('data-src')||img.attr('src'))}); } return {list,hasNextPage:!!doc.selectFirst('#blog-pager li.next a').attr('href')}; }
  async getPopular(page){ return this.catalog('/manga/'+page+'?orderby=trending'); }
  async getLatestUpdates(page){ return this.catalog('/manga/'+page); }
  async search(query,page){ if(!query||!query.trim())return this.getPopular(page); return this.catalog('/search?q='+encodeURIComponent(query.trim().replace(/'/g,'’'))+'&page='+page); }
  getFilterList(){return [];}
  async getDetail(url){ const doc=await this.document(url),text=q=>(doc.selectFirst(q).text||'').replace(/\s+/g,' ').trim(), cover=doc.selectFirst('.summary_image img'); const chapters=[]; for(const el of doc.select('ul.row-content-chapter li')){const a=el.selectFirst('a'), link=this.absolute(a.attr('href')),name=(a.text||'').trim();if(link&&name)chapters.push({name,url:link});} if(!chapters.length)throw new Error('MangaDass returned no chapters; the site layout or access may have changed.'); return {name:text('.post-title h1'),link:this.absolute(url),imageUrl:this.absolute(cover.attr('data-src')||cover.attr('src')),description:text('.dsct, .ss-manga, .post-content_item .entry-content'),author:text('.author-content'),genre:doc.select('.genres-content a').map(x=>(x.text||'').trim()).filter(Boolean),status:5,chapters}; }
  async getPageList(url){const doc=await this.document(url),headers=this.getHeaders();const pages=doc.select('.read-content img').map(x=>this.absolute(x.attr('data-src')||x.attr('src'))).filter(Boolean);if(!pages.length)throw new Error('MangaDass returned no chapter images.');return pages.map(url=>({url,headers}));}
}
