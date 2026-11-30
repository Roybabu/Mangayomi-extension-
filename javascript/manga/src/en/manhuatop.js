const mangayomiSources = [{id: 817629307, name: 'ManhuaTop (Roybabu)', lang: 'en', baseUrl: 'https://manhuatop.org', typeSource: 'single', itemType: 0, version: '0.1.3', pkgPath: 'manga/src/en/manhuatop.js'}];
class DefaultExtension extends MProvider {
  constructor() { super(); this.client = new Client(); }
  getHeaders() { return { Referer: 'https://manhuatop.org/' }; }
  absolute(url) { if (!url) return ''; url = String(url).trim(); if (url.startsWith('//')) return 'https:' + url; if (/^https?:\/\//i.test(url)) return url; url = url.replace(/^(undefined|null)(?=\/)/, ''); return 'https://manhuatop.org' + (url.startsWith('/') ? '' : '/') + url; }
  async page(url) { const resolved = this.absolute(url); if (!resolved) throw new Error('Missing ManhuaTop URL'); const r = await this.client.get(resolved, this.getHeaders()); if (r.statusCode !== 200) throw new Error('ManhuaTop returned HTTP ' + r.statusCode); return new Document(r.body); }
  parseList(doc) {
    const list = [], seen = new Set();
    for (const card of doc.select('li.manga-card')) {
      const a = card.selectFirst('h3 a'), img = card.selectFirst('img');
      if (!a || !img) continue;
      const link = this.absolute(a.attr('href')), name = a.text.trim(), imageUrl = this.absolute(img.attr('src'));
      if (link && name && !seen.has(link)) { seen.add(link); list.push({name, link, imageUrl}); }
    }
    return list;
  }
  async getPopular(page) { const doc = await this.page('/series/' + (Number(page) > 1 ? 'page/' + page + '/' : '') + '?sort=views'); const list = this.parseList(doc); return {list, hasNextPage: list.length > 0 && !!doc.selectFirst('a[href*="/page/' + (Number(page) + 1) + '/"], a[href*="page=' + (Number(page) + 1) + '"]').attr('href')}; }
  async getLatestUpdates(page) { const doc = await this.page('/series/' + (Number(page) > 1 ? 'page/' + page + '/' : '') + '?sort=latest_update'); const list = this.parseList(doc); return {list, hasNextPage: list.length > 0 && !!doc.selectFirst('a[href*="/page/' + (Number(page) + 1) + '/"], a[href*="page=' + (Number(page) + 1) + '"]').attr('href')}; }
  async search(query, page) { const doc = await this.page('/search/?q=' + encodeURIComponent(query) + '&page=' + page); const list = this.parseList(doc); return {list, hasNextPage: list.length > 0 && !!doc.selectFirst('a[href*="/page/' + (Number(page) + 1) + '/"], a[href*="page=' + (Number(page) + 1) + '"]').attr('href')}; }
  async getDetail(url) {
    const base = this.absolute(url).split('?')[0]; if (!base) throw new Error('Missing ManhuaTop title URL; reopen it from the source list'); let next = base + '?tab=chapters'; let doc = await this.page(next); const original = doc;
    const chapters = [], seen = new Set();
    for (let page = 1; page <= 100; page++) {
      if (page > 1) doc = await this.page(next);
      for (const item of doc.select('article.chapter-item a')) {
        const url = this.absolute(item.attr('href')), name = item.selectFirst('strong')?.text?.trim() || item.text.trim();
        if (url && !seen.has(url)) { seen.add(url); chapters.push({name, url}); }
      }
      const link = doc.selectFirst('a[href*="chapter_page=' + (page + 1) + '"]');
      const nextHref = link.attr('href');
      if (!nextHref) break;
      next = this.absolute(nextHref);
    }
    const image = original.selectFirst('img');
    return {link: base, name: original.selectFirst('h1')?.text?.trim() || '', imageUrl: image ? this.absolute(image.attr('src')) : '', description: original.selectFirst('.synopsis')?.text?.trim() || '', chapters};
  }
  async getPageList(url) { const doc = await this.page(url); return doc.select('figure.reader-image img').map(img => ({url: this.absolute(img.attr('src'))})); }
  getFilterList() { return []; }
}
