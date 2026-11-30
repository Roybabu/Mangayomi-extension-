const mangayomiSources = [{
  "id": 817629302,
  "name": "Rizz Fables",
  "lang": "en",
  "baseUrl": "https://rizzfables.com",
  "apiUrl": "",
  "iconUrl": "https://rizzfables.com/favicon.ico",
  "typeSource": "single",
  "itemType": 0,
  "version": "0.1.5",
  "pkgPath": "manga/src/en/rizzfables.js"
}];

class DefaultExtension extends MProvider {
  constructor() { super(); this.client = new Client(); }
  getHeaders() { return { Referer: 'https://rizzfables.com/' }; }
  absolute(value) {
    const url = String(value || '').trim();
    if (!url) return '';
    if (url.startsWith('//')) return 'https:' + url;
    if (/^https?:\/\//i.test(url)) return url;
    return 'https://rizzfables.com' + (url.startsWith('/') ? '' : '/') + url;
  }
  async document(url) {
    const response = await this.client.get(this.absolute(url), this.getHeaders());
    if (response.statusCode === 403) throw new Error('Rizz Fables denied access. Open it in WebView and retry.');
    if (response.statusCode !== 200) throw new Error('Rizz Fables returned HTTP ' + response.statusCode);
    const body = response.body || '';
    if (/performing security verification|just a moment\.\.\.|cf-challenge/i.test(body)) {
      throw new Error('Rizz Fables requires verification. Open the source WebView and retry.');
    }
    return new Document(body);
  }
  async catalog(query, page, sort) {
    if (Number(page) > 1) return { list: [], hasNextPage: false };
    const doc = await this.document('/series');
    const cards = doc.select('#set_bs .bsx a');
    if (!cards.length) throw new Error('No series found. The site may require verification or its layout may have changed.');
    const term = String(query || '').trim().toLowerCase();
    const list = [];
    for (const card of cards) {
      const image = card.selectFirst('img');
      const title = card.attr('title') || (image ? image.attr('alt') : '');
      const link = this.absolute(card.attr('href'));
      if (!title || !link || (term && !title.toLowerCase().includes(term))) continue;
      list.push({ name: title.trim(), link, imageUrl: image ? this.absolute(image.attr('data-src') || image.attr('data-lazy-src') || image.attr('src')) : '' });
    }
    if (sort === 'title') list.sort((a, b) => a.name.localeCompare(b.name));
    return { list, hasNextPage: false };
  }
  async filtered(query, page, filters) {
    if (Number(page) > 1) return {list:[], hasNextPage:false};
    const get = type => (filters || []).find(f => f.type === type);
    const selected = type => { const f = get(type); return f && f.values && f.values[f.state] ? f.values[f.state].value : 'all'; };
    const group = get('genre'), genres = group && Array.isArray(group.state) ? group.state.filter(g=>g.state).map(g=>g.value) : [];
    const parts = genres.map(g=>'genres_checked%5B%5D='+encodeURIComponent(g));
    parts.push('StatusValue='+encodeURIComponent(selected('status')), 'TypeValue='+encodeURIComponent(selected('type')), 'OrderValue='+encodeURIComponent(selected('order')));
    const headers = {...this.getHeaders(), 'Content-Type':'application/x-www-form-urlencoded', 'X-Requested-With':'XMLHttpRequest'};
    const response = await this.client.post('https://rizzfables.com/Index/filter_series', headers, parts.join('&'));
    if (response.statusCode !== 200) throw new Error('Rizz Fables filter returned HTTP '+response.statusCode);
    let items; try { items = JSON.parse(response.body); } catch(e) { throw new Error('Rizz Fables filter returned an unexpected response'); }
    if (!Array.isArray(items)) throw new Error('Rizz Fables filter returned an unexpected list');
    const term = String(query || '').trim().toLowerCase();
    const list = items.filter(x=>x && x.title && (!term || x.title.toLowerCase().includes(term))).map(x=>{
      let slug=x.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-s-/,'s-').replace(/-ll-/,'ll-');
      const image=String(x.image_url || '');
      return {name:x.title, link:this.absolute('/series/r2311170-'+slug), imageUrl:image ? this.absolute(/^https?:\/\//i.test(image) || image.startsWith('/') ? image : '/assets/images/'+image) : ''};
    });
    return {list,hasNextPage:false};
  }
  async getPopular(page) { return this.catalog('', page); }
  async getLatestUpdates(page) { return this.filtered('', page, [{type:'order',state:1,values:[{value:'all'},{value:'update'}]}]); }
  async search(query, page, filters) { return this.filtered(query, page, filters); }
  getFilterList() {
    const option=(name,value)=>({type_name:'SelectOption',name,value});
    const select=(type,name,values)=>({type,type_name:'SelectFilter',name,state:0,values:values.map(x=>option(x[0],x[1]))});
    const genres=[["Abilities","2"],["Action","3"],["Adaptation","4"],["Adventure","5"],["Another Chance","6"],["Apocalypse","7"],["Based On A Novel","8"],["Cheat","9"],["Comedy","10"],["Conspiracy","11"],["Cultivation","12"],["Demon","13"],["Demon King","14"],["Dragon","15"],["Drama","16"],["Drop","17"],["Dungeon","18"],["Dungeons","19"],["Fantasy","20"],["Game","21"],["Genius","22"],["Ghosts","23"],["Harem","24"],["Hero","25"],["Hidden Identity","26"],["HighFantasy","27"],["Historical","28"],["Horror","29"],["Isekai","30"],["Kingdom Building","31"],["Korean","32"],["Magic","33"],["Manhwa","34"],["Martial Arts","35"],["Mature","36"],["Mecha","37"],["Medical","38"],["Military","39"],["Misunderstanding","40"],["MMORPG","41"],["Monster","42"],["Murim","43"],["Mystery","44"],["Necromancer","45"],["Noble","46"],["Overpowered","47"],["Parody","48"],["Pets","49"],["Psycho","50"],["Psychological","51"],["Rebirth","52"],["Reincarnation","53"],["Returner","54"],["Revenge","55"],["Romance","56"],["School Life","57"],["Sci-fi","58"],["Seinen","59"],["Shota","60"],["Shounen","61"],["Slice of Life","62"],["Spirits","63"],["Strategy","64"],["Supernatural","65"],["Survival","66"],["System","67"],["Time Control","68"],["Tower","69"],["Tragedy","70"],["Video Game","71"],["Virtual Reality","72"],["War","73"],["Weak To Strong","74"],["Webtoon","75"],["Wuxia","76"],["Xianxia","77"],["Zombies","78"],["Thriller","79"],["Bullying","81"]];
    return [
      {type:'genre',type_name:'GroupFilter',name:'Genres',state:genres.map(x=>({type:'genre_item',type_name:'CheckBox',name:x[0],value:x[1],state:false}))},
      select('status','Status',[['All','all'],['Ongoing','ongoing'],['Completed','completed'],['Hiatus','hiatus'],['Season End','season']]),
      select('type','Type',[['All','all'],['Manga','manga'],['Manhwa','manhwa'],['Manhua','manhua'],['Comic','comic'],['Novel','novel']]),
      select('order','Order by',[['Default','all'],['A–Z','title'],['Z–A','titlereverse'],['Latest update','update'],['Recently added','latest'],['Popular','popular']])
    ];
  }
  async getDetail(url) {
    const doc = await this.document(url);
    const first = selector => doc.selectFirst(selector);
    const text = selector => { const node = first(selector); return node ? node.text.trim() : ''; };
    const img = first('.thumb img');
    const genre = doc.select('.mgen a').map(node => node.text.trim()).filter(Boolean);
    const chapters = [];
    for (const link of doc.select('#chapterlist li a')) {
      const name = link.selectFirst('.chapternum');
      const date = link.selectFirst('.chapterdate');
      const timestamp = date ? Date.parse(date.text.trim()) : NaN;
      const chapterUrl = this.absolute(link.attr('href'));
      if (name && chapterUrl) chapters.push({ name: name.text.trim().replace(/\s+/g, ' '), url: chapterUrl, dateUpload: isNaN(timestamp) ? null : String(timestamp) });
    }
    if (!chapters.length) throw new Error('No chapters found. The site may have changed or require verification.');
    return { name: text('h1.entry-title'), imageUrl: img ? this.absolute(img.attr('data-src') || img.attr('data-lazy-src') || img.attr('src')) : '', description: text('#description-container'), genre, status: 5, chapters };
  }
  async getPageList(url) {
    const doc = await this.document(url);
    const pages = [];
    for (const img of doc.select('#readerarea > img')) {
      const src = this.absolute(img.attr('data-src') || img.attr('src'));
      if (src) pages.push({ url: src, headers: this.getHeaders() });
    }
    if (!pages.length) throw new Error('No chapter images found. The site may have changed or require verification.');
    return pages;
  }
}

