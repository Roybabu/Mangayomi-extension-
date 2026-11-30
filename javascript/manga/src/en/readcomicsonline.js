const mangayomiSources = [{
  id: 817629301,
  name: 'Read Comics Online',
  lang: 'en',
  baseUrl: 'https://readcomicsonline.ru',
  apiUrl: '',
  iconUrl: 'https://readcomicsonline.ru/favicon.ico',
  typeSource: 'single',
  itemType: 0,
  version: '0.1.5',
  pkgPath: 'manga/src/en/readcomicsonline.js'
}];

class DefaultExtension extends MProvider {
  constructor() { super(); this.client = new Client(); }
  getHeaders() { return { Referer: 'https://readcomicsonline.ru/' }; }
  absolute(url) {
    if (!url) return '';
    if (url.startsWith('//')) return 'https:' + url;
    if (/^https?:\/\//i.test(url)) return url;
    return 'https://readcomicsonline.ru' + (url.startsWith('/') ? '' : '/') + url;
  }
  async document(url) {
    const res = await this.client.get(this.absolute(url), this.getHeaders());
    if (res.statusCode === 403) throw new Error('Read Comics Online denied access. Open it in WebView and complete any verification.');
    if (res.statusCode !== 200) throw new Error('Read Comics Online returned HTTP ' + res.statusCode);
    const body = res.body || '';
    if (/performing security verification|just a moment\.\.\.|cf-challenge/i.test(body)) {
      throw new Error('Website security verification required. Open the source in WebView and try again.');
    }
    return new Document(body);
  }
  async catalog(url) {
    const doc = await this.document(url);
    const list = [];
    const seen = {};
    // Catalog uses cards; search uses linked cards.
    for (const card of doc.select('main div.group, main a.group')) {
      let linkElement = card.selectFirst('a[href*="/comic/"]');
      let link = (linkElement ? linkElement.attr('href') : '') || card.attr('href');
      link = this.absolute(link);
      if (!/\/comic\/[^/]+\/?(?:\?.*)?$/.test(link) || seen[link]) continue;
      const img = card.selectFirst('img');
      const name = (linkElement ? linkElement.text || '' : '').trim() || (img ? img.attr('alt') || '' : '').trim() || (card.text || '').trim();
      if (!name) continue;
      seen[link] = true;
      list.push({ name, link, imageUrl: img ? this.absolute(img.attr('src')) : '' });
    }
    const next = doc.selectFirst('a[rel=next]');
    return { list, hasNextPage: !!(next && next.attr('href')) };
  }
  async getPopular(page) { return this.catalog('/comic-list?sort=views&page=' + page); }
  async getLatestUpdates(page) { return this.catalog('/comic-list?sort=latest&page=' + page); }
  async search(query, page, filters) {
    const chosen = type => {
      const filter = (filters || []).find(f => f.type === type);
      const option = filter && filter.values && filter.values[filter.state];
      return option ? String(option.value || '') : '';
    };
    const status = chosen('status'), type = chosen('type'), category = chosen('category'), sort = chosen('sort');
    const term = String(query || '').trim();
    if (term || status || type || category) {
      if (sort && sort !== 'az') throw new Error('Directory sorting is separate from advanced search on this website. Set Order by to A–Z to use search filters.');
      return this.catalog('/advanced-search?name=' + encodeURIComponent(term) +
        '&status_id=' + encodeURIComponent(status) + '&type_id=' + encodeURIComponent(type) +
        '&category=' + encodeURIComponent(category) + '&page=' + encodeURIComponent(page));
    }
    return this.catalog('/comic-list?sort=' + encodeURIComponent(sort || 'az') + '&page=' + encodeURIComponent(page));
  }
  getFilterList() {
    const select = (type, name, options) => ({type, type_name:'SelectFilter', name, state:0,
      values:options.map(o => ({type_name:'SelectOption', name:o[0], value:o[1]}))});
    return [
      select('status', 'Status', [['Any',''],['Ongoing','1'],['Complete','2']]),
      select('type', 'Type', [['Any',''],['DC Comics','1'],['Marvel Comics','2'],['Other Comics','3']]),
      select('category', 'Category', [['Any',''], ...[["215 Ink","75"],["451","58"],["AAM-Markosia","70"],["Ablaze","94"],["Abstract Studio","76"],["Action Lab","53"],["Aftershock Comics","51"],["Ahoy Comics","90"],["Albatross","77"],["Alien Books","111"],["Alterna Comics","84"],["American Gothic Press","73"],["American Mythology","54"],["Amryl Entertainment","89"],["Antartic Press","52"],["Archie","40"],["ARH Comix","78"],["Aspen","72"],["Avatar Press","67"],["AWA Studios","101"],["Bad Idea","113"],["Benitez","86"],["Black Mask","59"],["Black Panel Press","105"],["Bongo","63"],["Boom Studios","35"],["Boundless","66"],["BroadSword Comics","69"],["Bubble","65"],["Chapterhouse Comics","60"],["Coffin Comics","92"],["Comics Experience","83"],["Darby Pop","42"],["Dark Horse","38"],["DC Comics","33"],["Devils Due","50"],["DSTLRY","109"],["Dynamite","36"],["Europe Comics","95"],["Fantagraphics","71"],["First Second","108"],["Graphic India","41"],["Heavy Metal","62"],["Hermes Press","57"],["Humanoids","96"],["Icon Comics","44"],["IDW","39"],["Ignition Press","112"],["Image Comics","47"],["Inverse","103"],["Joe Books","81"],["Legendary Comics","79"],["Lion Forge","85"],["MAD","82"],["Mad Cave","91"],["Magnetic Press","93"],["Marvel Comics","34"],["Monkeybrain","80"],["One Shots & TPBs","17"],["Oni Press","43"],["Rebellion","37"],["Red 5","61"],["SAF Comics","99"],["Scholastic","100"],["Scout Comics","106"],["Soleil","98"],["Source Point Press","107"],["Space Goat Productions","68"],["Storm King","87"],["Stranger Comics","102"],["Sucker","88"],["TKO","97"],["Top Cow","56"],["Top Shelf","64"],["Udon","46"],["United Plankton","45"],["Valiant","48"],["Vault","74"],["Vertigo","49"],["Virus","104"],["Yen Press","110"],["Zenescope","55"]]]),
      select('sort', 'Order by (directory only)', [['A–Z','az'],['Z–A','za'],['Most viewed','views'],['Latest update','latest']])
    ];
  }
  async getDetail(url) {
    const doc = await this.document(url);
    const title = doc.selectFirst('main h1');
    const image = doc.selectFirst('main img');
    const synopsis = doc.selectFirst('main div.bg-ink-900 p');
    const genres = doc.select('main dl a').map(e => e.text.trim());
    const statuses = doc.select('main span');
    let status = 5;
    for (const el of statuses) {
      const s = el.text.trim().toLowerCase();
      if (s === 'ongoing') { status = 0; break; }
      if (s === 'complete' || s === 'completed') { status = 1; break; }
    }
    const chapters = [];
    for (const ch of doc.select('main section a[href*="/comic/"]')) {
      const link = this.absolute(ch.attr('href'));
      const spans = ch.select('span');
      const name = spans.length ? spans[0].text.trim() : ch.text.trim();
      if (!link || !name) continue;
      const date = spans.length > 1 ? Date.parse(spans[1].text.trim()) : NaN;
      chapters.push({ name, url: link, dateUpload: isNaN(date) ? null : String(date) });
    }
    return { name: title ? title.text.trim() : '', imageUrl: image ? this.absolute(image.attr('src')) : '', description: synopsis ? synopsis.text.trim() : '', genre: genres, status, chapters };
  }
  async getPageList(url) {
    const doc = await this.document(url);
    const imgs = doc.select('#reader-all img');
    const pages = imgs.map(img => this.absolute(img.attr('src'))).filter(Boolean);
    if (!pages.length) {
      const single = doc.selectFirst('#reader-img');
      if (single && single.attr('src')) pages.push(this.absolute(single.attr('src')));
    }
    if (!pages.length) throw new Error('No comic pages found. The website may have changed or require verification.');
    return pages.map(page => ({ url: page, headers: this.getHeaders() }));
  }
}
