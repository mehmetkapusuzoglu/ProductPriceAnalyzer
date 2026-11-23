import React, { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ExtractedProductPreview } from '@ppa/shared';
import { isWebViewAvailable } from '../services/webviewAvailability';

/**
 * Runs via injectedJavaScript on every document load (survives SPA/full nav).
 * Manual re-inject only nudges or force-sends — never clears a live lock mid-flight
 * unless the document was replaced (new load).
 */
const EXTRACT_JS = `
(function() {
  function post(payload) {
    try { window.ReactNativeWebView.postMessage(JSON.stringify(payload)); } catch (e) {}
  }

  if (window.__ppaExtractSent) { true; return; }

  // Same document already extracting — nudge only
  if (typeof window.__ppaSend === 'function' && window.__ppaExtractLock) {
    try { window.__ppaSend(false); } catch (e) {}
    true; return;
  }

  var TOKEN = '__ppaExtract_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
  window.__ppaExtractLock = TOKEN;
  window.__ppaExtractSent = false;

  function parseMoney(raw) {
    if (raw == null) return null;
    if (typeof raw === 'number') return isFinite(raw) && raw >= 50 ? raw : null;
    var s = String(raw).replace(/\\s/g, '').replace(/[₺TL]/gi, '');
    if (!s) return null;
    if (s.indexOf(',') >= 0) {
      s = s.replace(/\\./g, '').replace(',', '.');
    } else if (/^\\d{1,3}(\\.\\d{3})+$/.test(s)) {
      s = s.replace(/\\./g, '');
    }
    var n = Number(s);
    return isFinite(n) && n >= 50 ? n : null;
  }

  function hbSkuFromUrl() {
    var m = (location.href || '').match(/-(?:p|pm)-([A-Za-z0-9]+)/i);
    return m ? m[1] : null;
  }

  function startHbListingsApi() {
    if (window.__ppaHbApiStarted) return;
    if (!/hepsiburada\\./i.test(location.hostname || '') || !isProductPath()) return;
    var sku = hbSkuFromUrl();
    if (!sku) return;
    window.__ppaHbApiStarted = true;
    fetch('/api/v1/product/listings/' + encodeURIComponent(sku), {
      credentials: 'include',
      headers: { Accept: 'application/json' }
    }).then(function(r) {
      if (!r.ok) throw new Error('hb-api-' + r.status);
      return r.json();
    }).then(function(json) {
      var listing = json && json.data && json.data.listings && json.data.listings[0];
      if (!listing) return;
      var price = listing.price && listing.price.value;
      if (price == null && listing.minimumPrice) price = listing.minimumPrice.value;
      if (price == null && listing.prices && listing.prices[0]) price = listing.prices[0].value;
      var pn = parseMoney(price);
      if (!pn) return;
      window.__ppaHbApi = {
        price: pn,
        sellerName: (listing.merchantName || (listing.merchantInfo && listing.merchantInfo.name) || 'Hepsiburada')
      };
      post({ ok: true, ping: true, hbApi: true, price: pn, href: location.href });
      try { send(false); } catch (e) {}
    }).catch(function(err) {
      post({ ok: true, ping: true, hbApi: false, error: String(err && err.message || err), href: location.href });
    });
  }

  function mangoProductIdFromUrl() {
    var m = (location.pathname || '').match(/\\/(\\d{6,})(?:\\/|$)/);
    return m ? m[1] : null;
  }

  function startMangoPriceApi() {
    if (window.__ppaMangoApiStarted) return;
    if (!/mango\\./i.test(location.hostname || '') || !isProductPath()) return;
    var id = mangoProductIdFromUrl();
    if (!id) return;
    window.__ppaMangoApiStarted = true;
    fetch('https://online-orchestrator.mango.com/v4/prices/products?channelId=shop&countryIso=TR&productId=' + encodeURIComponent(id), {
      credentials: 'include',
      headers: { Accept: 'application/json' }
    }).then(function(r) {
      if (!r.ok) throw new Error('mango-api-' + r.status);
      return r.json();
    }).then(function(json) {
      if (!json || typeof json !== 'object') return;
      var pn = null;
      for (var key in json) {
        if (!Object.prototype.hasOwnProperty.call(json, key)) continue;
        var def = json[key] && json[key].default;
        if (def && def.price != null) {
          pn = parseMoney(def.price);
          if (pn) break;
        }
      }
      if (!pn) return;
      window.__ppaMangoApi = { price: pn, sellerName: 'Mango' };
      post({ ok: true, ping: true, mangoApi: true, price: pn, href: location.href });
      try { send(false); } catch (e) {}
    }).catch(function(err) {
      post({ ok: true, ping: true, mangoApi: false, error: String(err && err.message || err), href: location.href });
    });
  }

  function hmArticleIdFromUrl() {
    var m = (location.pathname || location.href || '').match(/productpage\\.(\\d+)/i);
    return m ? m[1] : null;
  }

  function hmTitleFromHtml(html) {
    if (!html) return null;
    var m = html.match(/"productName"\\s*:\\s*"((?:\\\\.|[^"\\\\])*)"/)
      || html.match(/property=["']og:title["'][^>]*content=["']([^"']+)["']/i)
      || html.match(/content=["']([^"']+)["'][^>]*property=["']og:title["']/i)
      || html.match(/<title[^>]*>([^<]+)<\\/title>/i);
    if (!m) return null;
    var raw = m[1].replace(/\\\\"/g, '"').replace(/\\\\u([0-9a-fA-F]{4})/g, function(_, h) {
      return String.fromCharCode(parseInt(h, 16));
    });
    var cleaned = cleanTitle(raw);
    var head = cleaned.split(/\\s[-–—]\\s/)[0].trim();
    if (head.length >= 3 && !/access denied|just a moment|^H&M$/i.test(head)) return head;
    return cleaned.length >= 3 ? cleaned : null;
  }

  function startHmPriceApi() {
    if (window.__ppaHmApiStarted) return;
    if (!/hm\\.com/i.test(location.hostname || '') || !isProductPath()) return;
    var id = hmArticleIdFromUrl();
    if (!id) return;
    window.__ppaHmApiStarted = true;
    window.__ppaHmApi = window.__ppaHmApi || { sellerName: 'H&M' };

    function applySearchProduct(product) {
      if (!product) return;
      if (product.productName) {
        var nt = cleanTitle(product.productName);
        if (nt) window.__ppaHmApi.title = nt;
      }
      if (window.__ppaHmApi.price == null && product.prices && product.prices[0]) {
        var sp = parseMoney(product.prices[0].price != null ? product.prices[0].price : product.prices[0].minPrice);
        if (sp) window.__ppaHmApi.price = sp;
      }
      if (product.brandName) window.__ppaHmApi.sellerName = product.brandName;
    }

    function afterHm() {
      post({
        ok: true,
        ping: true,
        hmApi: !!(window.__ppaHmApi && (window.__ppaHmApi.price || window.__ppaHmApi.title)),
        price: window.__ppaHmApi && window.__ppaHmApi.price,
        title: window.__ppaHmApi && window.__ppaHmApi.title,
        href: location.href
      });
      try { send(false); } catch (e) {}
      // Have both from API — force through even if DOM is Access Denied shell
      if (window.__ppaHmApi && window.__ppaHmApi.price && window.__ppaHmApi.title) {
        try { send(true); } catch (e3) {}
      }
      [600, 1500, 3000, 5000, 8000].forEach(function(ms) {
        setTimeout(function() { try { send(false); } catch (e2) {} }, ms);
      });
    }

    // 1) search-services: productName + prices (best for name+price together)
    var nameP = fetch('https://api.hm.com/search-services/v1/tr_tr/search/byids?ids=' + encodeURIComponent(id) + '&touchPoint=DESKTOP', {
      credentials: 'omit',
      headers: { Accept: 'application/json' }
    }).then(function(r) {
      if (!r.ok) throw new Error('hm-search-' + r.status);
      return r.json();
    }).then(function(json) {
      applySearchProduct(json && json.articles && json.articles.productList && json.articles.productList[0]);
    }).catch(function() {});

    // 2) ofg: price backup when search blocked by CORS
    var priceP = fetch('https://ofg.hm.com/pdh-get-price-by-code/v1/price/get-price-by-code/hm-turkey/online/' + encodeURIComponent(id) + '/tr?sellable=true', {
      credentials: 'include',
      headers: { Accept: 'application/json' }
    }).then(function(r) {
      if (!r.ok) throw new Error('hm-price-' + r.status);
      return r.json();
    }).then(function(json) {
      if (window.__ppaHmApi.price != null) return;
      var pn = parseMoney(json && (json.whitePriceValue || json.whitePrice || json.redPriceValue));
      if (pn) {
        window.__ppaHmApi.price = pn;
        window.__ppaHmApi.sellerName = window.__ppaHmApi.sellerName || 'H&M';
      }
    }).catch(function(err) {
      post({ ok: true, ping: true, hmApi: false, error: String(err && err.message || err), href: location.href });
    });

    var htmlP = fetch(location.href, { credentials: 'include', headers: { Accept: 'text/html' } })
      .then(function(r) { return r.text(); })
      .then(function(html) {
        if (!window.__ppaHmApi.title) {
          var t = hmTitleFromHtml(html);
          if (t) window.__ppaHmApi.title = t;
        }
      })
      .catch(function() {});

    Promise.all([nameP, priceP, htmlP]).then(afterHm).catch(afterHm);
  }

  function cleanTitle(t) {
    if (!t) return '';
    return String(t)
      .replace(/\\s+Fiyatı(?:\\s+ve\\s+Özellikleri)?\\s*$/i, '')
      .replace(/\\s*\\|\\s*Hepsiburada.*$/i, '')
      .replace(/\\s*[-–—]\\s*Teknosa.*$/i, '')
      .replace(/\\s*\\|\\s*Teknosa.*$/i, '')
      .replace(/\\s*\\|\\s*ZARA.*$/i, '')
      .replace(/\\s*\\|\\s*MANGO.*$/i, '')
      .replace(/\\s*\\|\\s*H&M.*$/i, '')
      .replace(/\\s*[-–—]\\s*Çocuk\\s*$/i, '')
      .replace(/\\s*[:|]\\s*Amazon\\.com\\.tr.*$/i, '')
      .replace(/\\s*[-–—]\\s*Amazon\\.com\\.tr.*$/i, '')
      .split('|')[0]
      .replace(/^["'\\s]+|["'\\s]+$/g, '')
      .trim();
  }

  function clickByText(re) {
    var nodes = document.querySelectorAll('button, a, input[type="submit"], span.a-button-text, [role="button"]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var label = (el.innerText || el.textContent || el.value || el.getAttribute('aria-label') || '').trim();
      if (re.test(label)) {
        try { el.click(); return true; } catch (e) {}
      }
    }
    return false;
  }

  function bypassWalls() {
    var cookieBtn = document.querySelector(
      '#sp-cc-accept, #onetrust-accept-btn-handler, #accept-cookie-notification, button[id*="accept"], [id*="Cookie"] button, [class*="cookie"] button, [class*="Cookie"] button'
    );
    if (cookieBtn) { try { cookieBtn.click(); } catch (e) {} }
    clickByText(/^(Kabul Et|Tümünü Kabul|Accept All|Accept|Reddet|Reject|Tamam|OK|Anladım|Onayla)$/i);
    clickByText(/Kabul Et/i);
    clickByText(/TÜM ÇEREZLERİ KABUL ET|Tum Cerezleri Kabul Et|ACCEPT ALL COOKIES/i);
    clickByText(/Tümünü kabul et|TÜMÜNÜ KABUL ET|Yalnızca gerekli çerezler|YALNIZCA GEREKLİ ÇEREZLER/i);
    clickByText(/izin.*kabul|accept.*cookie|çerez.*kabul/i);
    var ot = document.querySelector('#onetrust-accept-btn-handler, #accept-recommended-btn-handler, .js-cookie-accept, button[class*="accept"], [id="cookies.button.acceptAll"]');
    if (ot) { try { ot.click(); } catch (e) {} }
    var form = document.querySelector('form[action*="validateCaptcha"]');
    if (form) {
      var btn = form.querySelector('button[type="submit"], .a-button-text, input[type="submit"]');
      if (btn) { try { btn.click(); } catch (e) {} }
      else { try { form.submit(); } catch (e) {} }
    }
    clickByText(/Alışverişe Devam|Continue shopping|Devam Et/i);
    try { window.scrollTo(0, Math.min(600, (document.body && document.body.scrollHeight) || 600)); } catch (e) {}
  }

  function isSoftWall() {
    var t = (document.title || '') + ' ' + (document.body ? document.body.innerText.slice(0, 1200) : '');
    if (/alışverişe devam|validateCaptcha|opfcaptcha|robot check|access denied|just a moment|cf-browser/i.test(t)) return true;
    if (document.querySelector('form[action*="validateCaptcha"]')) return true;
    return false;
  }

  function isHbHome() {
    var path = (location.pathname || '/');
    return /hepsiburada\\./i.test(location.hostname || '') && !/-(?:p|pm)-[A-Za-z0-9]+/i.test(path + location.href);
  }

  function isProductPath() {
    var href = location.href || '';
    var host = location.hostname || '';
    if (/\\/(?:dp|gp\\/product)\\//i.test(href)) return true;
    if (/hepsiburada\\./i.test(host) && /-(?:p|pm)-[A-Za-z0-9]+/i.test(href)) return true;
    if (/teknosa\\./i.test(host) && /-p-\\d+/i.test(href)) return true;
    if (/zara\\./i.test(host) && /-p\\d+/i.test(href)) return true;
    if (/mango\\./i.test(host) && /\\/p\\//i.test(href) && /\\/\\d{6,}\\//.test(href)) return true;
    if (/hm\\.com/i.test(host) && /productpage\\.\\d+/i.test(href)) return true;
    return false;
  }

  function priceFromEl(el) {
    if (!el) return null;
    return parseMoney(
      el.getAttribute('content') ||
      el.getAttribute('value') ||
      el.getAttribute('data-price') ||
      el.textContent ||
      ''
    );
  }

  function amazonBuyBoxPrice() {
    var display = document.querySelector('#corePriceDisplay_desktop_feature_div');
    if (display) {
      var offs = display.querySelectorAll('.a-price .a-offscreen');
      for (var i = 0; i < offs.length; i++) {
        var raw = (offs[i].textContent || '').trim();
        if (!raw) continue;
        var fromOff = parseMoney(raw);
        if (fromOff) return fromOff;
      }
      var whole = display.querySelector('.a-price-whole');
      var frac = display.querySelector('.a-price-fraction');
      if (whole) {
        var w = (whole.textContent || '').replace(/[^\\d.]/g, '');
        var f = frac ? (frac.textContent || '').replace(/\\D/g, '') : '00';
        var fromParts = parseMoney(w + ',' + (f || '00'));
        if (fromParts) return fromParts;
      }
    }
    var twister = document.querySelector('input#twister-plus-price-data-price');
    if (twister) {
      var fromTwister = parseMoney(twister.value || twister.getAttribute('value') || '');
      if (fromTwister) return fromTwister;
    }
    var core = document.querySelector('#corePrice_feature_div, #corePrice_mobile_feature_div');
    if (core) {
      var coreOff = core.querySelector('.a-price .a-offscreen');
      if (coreOff) {
        var fromCore = parseMoney((coreOff.textContent || '').trim());
        if (fromCore) return fromCore;
      }
    }
    var html = document.documentElement ? document.documentElement.innerHTML : '';
    var twHtml = html.match(/id=["']twister-plus-price-data-price["'][^>]*value=["']([^"']+)["']/i)
      || html.match(/value=["']([^"']+)["'][^>]*id=["']twister-plus-price-data-price["']/i);
    if (twHtml) {
      var fromTwHtml = parseMoney(twHtml[1]);
      if (fromTwHtml) return fromTwHtml;
    }
    var pam = html.match(/"priceAmount"\\s*:\\s*(\\d+(?:\\.\\d+)?)\\s*,\\s*"currencySymbol"\\s*:\\s*"TL"/i);
    if (pam) return parseMoney(pam[1]);
    return null;
  }

  function walkHbJson(node, depth, into) {
    if (!node || depth > 10) return;
    if (Array.isArray(node)) {
      for (var i = 0; i < node.length; i++) walkHbJson(node[i], depth + 1, into);
      return;
    }
    if (typeof node !== 'object') return;
    for (var key in node) {
      if (!Object.prototype.hasOwnProperty.call(node, key)) continue;
      var value = node[key];
      if (!into.title && /^(name|productName|product_name|title)$/i.test(key) && typeof value === 'string') {
        var ct = cleanTitle(value);
        if (ct.length >= 3 && !/^Hepsiburada$/i.test(ct)) into.title = ct;
      }
      if (into.price == null && /^(price|currentPrice|sellingPrice|discountedPrice|finalPrice|priceWithDecimal|listingPrice|valueAmount|priceAmount|amount)$/i.test(key)) {
        var pn = parseMoney(value);
        if (pn) into.price = pn;
      }
      if (!into.imageUrl && /^(image|imageUrl|imageURL|mediaUrl)$/i.test(key) && typeof value === 'string' && /^https?:\\/\\//i.test(value)) {
        into.imageUrl = value;
      }
      if (value && typeof value === 'object') walkHbJson(value, depth + 1, into);
    }
  }

  function hepsiburadaFromJson() {
    var into = { title: null, price: null, imageUrl: null };
    var next = document.querySelector('script#__NEXT_DATA__');
    if (next) {
      try { walkHbJson(JSON.parse(next.textContent || 'null'), 0, into); } catch (e) {}
    }
    try {
      if (window.__PRELOADED_STATE__) walkHbJson(window.__PRELOADED_STATE__, 0, into);
    } catch (e) {}
    try {
      if (window.__INITIAL_STATE__) walkHbJson(window.__INITIAL_STATE__, 0, into);
    } catch (e) {}
    var scripts = document.querySelectorAll('script[type="application/ld+json"]');
    for (var i = 0; i < scripts.length; i++) {
      try {
        var json = JSON.parse(scripts[i].textContent || 'null');
        var nodes = Array.isArray(json) ? json : [json];
        for (var j = 0; j < nodes.length; j++) {
          var node = nodes[j];
          if (!node || typeof node !== 'object') continue;
          var type = String(node['@type'] || '');
          if (/WebPage|Product/i.test(type) && node.name && !into.title) into.title = cleanTitle(node.name);
          if (/Product/i.test(type)) {
            if (node.image && !into.imageUrl) {
              into.imageUrl = typeof node.image === 'string' ? node.image : (node.image[0] || null);
            }
            var offers = node.offers;
            var list = Array.isArray(offers) ? offers : (offers ? [offers] : []);
            for (var k = 0; k < list.length; k++) {
              var o = list[k] || {};
              if (into.price == null) into.price = parseMoney(o.price != null ? o.price : o.lowPrice);
            }
          }
        }
      } catch (e) {}
    }
    if (into.price == null || !into.title) {
      var html = document.documentElement ? document.documentElement.innerHTML : '';
      if (into.price == null) {
        var pm = html.match(/data-test-id=["']price-current-price["'][^>]*>([^<]{3,80})</i)
          || html.match(/data-test-id=["']default-price["'][^>]*>([^<]{3,80})</i)
          || html.match(/"currentPrice"\\s*:\\s*(\\d+(?:[.,]\\d+)?)/i)
          || html.match(/"price"\\s*:\\s*(\\d+(?:[.,]\\d+)?)\\s*,\\s*"currency"\\s*:\\s*"TRY"/i);
        if (pm) into.price = parseMoney(pm[1]);
      }
      if (!into.title) {
        var tm = html.match(/data-test-id=["']title["'][^>]*>([^<]{3,120})</i)
          || html.match(/id=["']product-name["'][^>]*>([^<]{3,120})</i);
        if (tm) into.title = cleanTitle(tm[1]);
      }
    }
    return into;
  }

  function hepsiburadaTitleDom() {
    var sels = ['h1#product-name', '[data-test-id="title"]', 'h1[data-test-id="title"]', '[data-test-id="product-name"]', 'h1'];
    for (var i = 0; i < sels.length; i++) {
      var el = document.querySelector(sels[i]);
      if (!el) continue;
      var t = cleanTitle(el.textContent || '');
      if (t.length >= 3 && !/^Hepsiburada$/i.test(t)) return t;
    }
    var og = document.querySelector('meta[property="og:title"]');
    if (og) return cleanTitle(og.getAttribute('content') || '');
    return cleanTitle(document.title || '');
  }

  function hepsiburadaPriceDom() {
    // default-price / data-test-id=price = satış fiyatı; price-current-price often list/strikethrough
    var sels = [
      '[data-test-id="default-price"]',
      '[data-test-id="price"]',
      '#offering-price',
      '[data-test-id="price-current-price"]',
      '.price-container [data-bind*=price]'
    ];
    for (var i = 0; i < sels.length; i++) {
      var p = priceFromEl(document.querySelector(sels[i]));
      if (p) return p;
    }
    var body = document.body ? document.body.innerText : '';
    var m = body.match(/(\\d{1,3}(?:\\.\\d{3})+,\\d{2})\\s*TL/);
    if (m) return parseMoney(m[1]);
    return null;
  }

  function teknosaPriceDom() {
    var sels = [
      '.pdp-prices .prd-prc2 .prc.prc-third',
      '.pdp-prices .prd-prc2',
      '.pdp-prices .pdp-prc2 .prc.prc-last',
      '.pdp-prices .pdp-prc2',
      '.pdp-prices .prc',
      '#addToCartButton'
    ];
    for (var i = 0; i < sels.length; i++) {
      if (sels[i] === '#addToCartButton') continue;
      var el = document.querySelector(sels[i]);
      var p = priceFromEl(el);
      if (p) return p;
    }
    // JSON embedded in PDP scripts: "price": "24950.00000000"
    var html = document.documentElement ? document.documentElement.innerHTML : '';
    var jm = html.match(/"price"\\s*:\\s*"(\\d+(?:\\.\\d+)?)"/);
    if (jm) {
      var fromJson = parseMoney(jm[1]);
      if (fromJson) return fromJson;
    }
    var box = document.querySelector('.pdp-prices, .pdp');
    if (box) {
      var tm = (box.innerText || '').match(/(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{2})?)\\s*TL/);
      if (tm) return parseMoney(tm[1]);
    }
    return null;
  }

  function teknosaTitleDom() {
    var h1 = document.querySelector('h1.pdp-title, h1.product-title, .pdp h1, h1');
    if (h1) {
      var t = cleanTitle(h1.textContent || '');
      if (t.length >= 3) return t;
    }
    var og = document.querySelector('meta[property="og:title"]');
    if (og) return cleanTitle(og.getAttribute('content') || '');
    return cleanTitle(document.title || '');
  }

  function zaraTitleDom() {
    var h1 = document.querySelector('h1.product-detail-info__header-name, h1.product-name, h1');
    if (h1) {
      var t = cleanTitle(h1.textContent || '');
      if (t.length >= 3) return t;
    }
    var og = document.querySelector('meta[property="og:title"]');
    if (og) return cleanTitle(og.getAttribute('content') || '');
    return cleanTitle(document.title || '');
  }

  function zaraPriceDom() {
    var sels = [
      '.product-detail-info__price .money-amount__main',
      '.product-detail-info__price .price-current__amount',
      '.product-detail-info__price-amount .money-amount__main',
      '.price-current__amount',
      '.money-amount__main',
      '.product-detail-info__price'
    ];
    for (var i = 0; i < sels.length; i++) {
      var p = priceFromEl(document.querySelector(sels[i]));
      if (p) return p;
    }
    // ld+json ProductGroup / Product offers
    var scripts = document.querySelectorAll('script[type="application/ld+json"]');
    for (var si = 0; si < scripts.length; si++) {
      try {
        var json = JSON.parse(scripts[si].textContent || 'null');
        var nodes = Array.isArray(json) ? json : [json];
        for (var j = 0; j < nodes.length; j++) {
          var node = nodes[j];
          if (!node || typeof node !== 'object') continue;
          var variants = node.hasVariant;
          var list = Array.isArray(variants) ? variants : [];
          for (var k = 0; k < list.length; k++) {
            var offers = list[k] && list[k].offers;
            var olist = Array.isArray(offers) ? offers : (offers ? [offers] : []);
            for (var oi = 0; oi < olist.length; oi++) {
              var pn = parseMoney(olist[oi] && olist[oi].price);
              if (pn) return pn;
            }
          }
          if (node.offers) {
            var top = Array.isArray(node.offers) ? node.offers : [node.offers];
            for (var ti = 0; ti < top.length; ti++) {
              var tp = parseMoney(top[ti] && top[ti].price);
              if (tp) return tp;
            }
          }
        }
      } catch (e) {}
    }
    return null;
  }

  function mangoTitleDom() {
    var h1 = document.querySelector('h1[class*="title"], h1');
    if (h1) {
      var t = cleanTitle(h1.textContent || '');
      if (t.length >= 3) return t;
    }
    var og = document.querySelector('meta[property="og:title"]');
    if (og) return cleanTitle(og.getAttribute('content') || '');
    return cleanTitle(document.title || '');
  }

  function mangoPriceDom() {
    if (window.__ppaMangoApi && window.__ppaMangoApi.price) return window.__ppaMangoApi.price;
    var finalEl = document.querySelector('[class*="y_asRG_finalPrice"], [class*="finalPrice"]:not([class*="Group"])');
    var p1 = priceFromEl(finalEl);
    if (p1) return p1;
    var group = document.querySelector('[class*="finalPriceGroup"]');
    if (group) {
      var gm = (group.textContent || '').match(/Güncel fiyat\\s*\\[?\\s*([\\d.,]+)\\s*TL/i)
        || (group.textContent || '').match(/([\\d.,]+)\\s*TL/);
      if (gm) {
        var gp = parseMoney(gm[1]);
        if (gp) return gp;
      }
    }
    return null;
  }

  function hmTitleDom() {
    if (window.__ppaHmApi && window.__ppaHmApi.title) return window.__ppaHmApi.title;
    var h1 = document.querySelector('h1');
    if (h1) {
      var t = cleanTitle(h1.textContent || '');
      if (t.length >= 3 && !/access denied|just a moment/i.test(t)) return t;
    }
    // __NEXT_DATA__ productArticleDetails.productName
    var next = document.querySelector('script#__NEXT_DATA__');
    if (next) {
      try {
        var nd = JSON.parse(next.textContent || 'null');
        var aem = nd && nd.props && nd.props.pageProps && nd.props.pageProps.productPageProps
          && nd.props.pageProps.productPageProps.aemData;
        var pn = aem && aem.productArticleDetails && aem.productArticleDetails.productName;
        if (pn) {
          var pnt = cleanTitle(pn);
          if (pnt.length >= 3) return pnt;
        }
        var metaTitle = aem && aem.pageData && aem.pageData.meta && (aem.pageData.meta.ogTitle || aem.pageData.meta.title);
        if (metaTitle) {
          var mt = cleanTitle(metaTitle).split(/\\s[-–—]\\s/)[0].trim();
          if (mt.length >= 3) return mt;
        }
      } catch (e) {}
    }
    // ProductGroup / Product name in ld+json
    var scripts = document.querySelectorAll('script[type="application/ld+json"]');
    for (var si = 0; si < scripts.length; si++) {
      try {
        var json = JSON.parse(scripts[si].textContent || 'null');
        var nodes = Array.isArray(json) ? json : [json];
        for (var j = 0; j < nodes.length; j++) {
          var node = nodes[j];
          if (!node || typeof node !== 'object') continue;
          var type = String(node['@type'] || '');
          if (/ProductGroup|Product/i.test(type) && typeof node.name === 'string') {
            var nt = cleanTitle(node.name);
            if (nt.length >= 3) return nt;
          }
          var variants = node.hasVariant;
          if (Array.isArray(variants) && variants[0] && variants[0].name) {
            var vt = cleanTitle(String(variants[0].name).split(/\\s[-–—]\\s/)[0] || '');
            if (vt.length >= 3) return vt;
          }
        }
      } catch (e) {}
    }
    var og = document.querySelector('meta[property="og:title"]');
    var raw = (og && og.getAttribute('content')) || document.title || '';
    var cleaned = cleanTitle(raw);
    if (cleaned) {
      var head = cleaned.split(/\\s[-–—]\\s/)[0].trim();
      if (head.length >= 3 && !/access denied|just a moment|^H&M$/i.test(head)) return head;
    }
    return cleaned;
  }

  function hmPriceDom() {
    if (window.__ppaHmApi && window.__ppaHmApi.price) return window.__ppaHmApi.price;
    var white = document.querySelector('[data-testid="white-price"], [data-testid="red-price"]');
    var p1 = priceFromEl(white);
    if (p1) return p1;
    // ProductGroup hasVariant offers (same shape as Zara)
    var fromLd = zaraPriceDom();
    if (fromLd) return fromLd;
    var body = document.body ? document.body.innerText : '';
    var m = body.match(/Fiyat:\\s*([\\d.,]+)\\s*TL/i);
    if (m) return parseMoney(m[1]);
    return null;
  }

  function pick() {
    bypassWalls();
    if (isHbHome() || !isProductPath()) {
      return {
        ok: true,
        warmup: true,
        title: null,
        price: null,
        href: location.href,
        bodyLen: document.body ? document.body.innerText.length : 0
      };
    }
    var host = (location.hostname || '').toLowerCase();
    var isAmazon = host.indexOf('amazon.') >= 0;
    var isHb = host.indexOf('hepsiburada.') >= 0;
    var isTeknosa = host.indexOf('teknosa.') >= 0;
    var isZara = host.indexOf('zara.') >= 0;
    var isMango = host.indexOf('mango.') >= 0;
    var isHm = host.indexOf('hm.com') >= 0;
    var title = '';
    var price = null;
    var imageUrl = null;
    var sellerName = null;
    var softWall = isSoftWall();

    if (isHb) {
      if (window.__ppaHbApi && window.__ppaHbApi.price) {
        price = window.__ppaHbApi.price;
        sellerName = window.__ppaHbApi.sellerName || 'Hepsiburada';
      }
      var hbJson = hepsiburadaFromJson();
      title = hbJson.title || '';
      if (price == null) price = hbJson.price;
      imageUrl = hbJson.imageUrl;
      if (!title) title = hepsiburadaTitleDom();
      if (price == null) price = hepsiburadaPriceDom();
      if (!imageUrl) {
        var ogHb = document.querySelector('meta[property="og:image"]');
        if (ogHb) imageUrl = ogHb.getAttribute('content');
      }
      if (!sellerName) sellerName = 'Hepsiburada';
    } else if (isTeknosa) {
      title = teknosaTitleDom();
      price = teknosaPriceDom();
      sellerName = 'Teknosa';
      var satici = document.body ? (document.body.innerText || '').match(/Satıcı:\\s*([^\\n]+)/i) : null;
      if (satici && satici[1]) sellerName = satici[1].trim().slice(0, 80);
      var ogTk = document.querySelector('meta[property="og:image"]');
      if (ogTk) imageUrl = ogTk.getAttribute('content');
    } else if (isZara) {
      title = zaraTitleDom();
      price = zaraPriceDom();
      sellerName = 'Zara';
      var ogZr = document.querySelector('meta[property="og:image"]');
      if (ogZr) imageUrl = ogZr.getAttribute('content');
    } else if (isMango) {
      title = mangoTitleDom();
      price = mangoPriceDom();
      sellerName = 'Mango';
      var ogMg = document.querySelector('meta[property="og:image"]');
      if (ogMg) imageUrl = ogMg.getAttribute('content');
    } else if (isHm) {
      title = hmTitleDom();
      price = hmPriceDom();
      sellerName = 'H&M';
      var ogHm = document.querySelector('meta[property="og:image"]');
      if (ogHm) imageUrl = ogHm.getAttribute('content');
    } else if (isAmazon) {
      var productTitle = document.querySelector('#productTitle, #title, h1');
      if (productTitle) title = cleanTitle(productTitle.textContent || '');
      if (!title) title = cleanTitle(document.title || '');
      price = amazonBuyBoxPrice();
      var ogImage = document.querySelector('meta[property="og:image"]');
      if (ogImage) imageUrl = ogImage.getAttribute('content');
    } else {
      title = hepsiburadaTitleDom() || cleanTitle(document.title || '');
      price = hepsiburadaPriceDom() || teknosaPriceDom() || amazonBuyBoxPrice();
    }

    if (/Amazon\\.com\\.tr/i.test(title) && title.length < 28) title = '';
    if (/^Hepsiburada$/i.test(title)) title = '';
    if (/attention required|robot check|captcha|access denied/i.test(title)) title = '';

    return {
      ok: true,
      captcha: softWall && !price,
      finalUrl: location.href,
      title: title || null,
      price: price,
      imageUrl: imageUrl,
      sellerName: sellerName,
      hasPriceNode: !!document.querySelector('[data-test-id="default-price"], [data-test-id="price"], [data-test-id="price-current-price"], [data-testid="white-price"], #corePrice_feature_div, input#twister-plus-price-data-price, [data-test-id="title"], h1'),
      bodyLen: document.body ? document.body.innerText.length : 0,
      viaApi: !!(
        (window.__ppaHbApi && window.__ppaHbApi.price) ||
        (window.__ppaHmApi && window.__ppaHmApi.price) ||
        (window.__ppaMangoApi && window.__ppaMangoApi.price)
      )
    };
  }

  function send(force) {
    try {
      if (window.__ppaExtractSent) return;
      if (window.__ppaExtractLock !== TOKEN) return;
      var payload = pick();
      if (payload.warmup) {
        if (force) post({ ok: true, ping: true, warmup: true, href: location.href, bodyLen: payload.bodyLen || 0 });
        return;
      }
      if (!payload.price && !force) return;
      if (!payload.price && force) {
        payload.final = true;
        window.__ppaExtractSent = true;
        post(payload);
        return;
      }
      if (payload.price) {
        // API often returns price before h1/og hydrates — wait for title unless forcing
        if (!payload.title && !force) return;
        window.__ppaExtractSent = true;
        post(payload);
      }
    } catch (e) {
      post({ ok: false, error: String(e), final: true });
    }
  }

  window.__ppaSend = send;

  post({
    ok: true,
    ping: true,
    href: location.href,
    product: isProductPath(),
    bodyLen: document.body ? document.body.innerText.length : 0,
    hasPriceNode: !!document.querySelector('[data-test-id="default-price"], [data-test-id="price"], [data-test-id="price-current-price"], [data-test-id="title"]')
  });

  startHbListingsApi();
  startMangoPriceApi();
  startHmPriceApi();

  try {
    var obs = new MutationObserver(function() {
      if (window.__ppaExtractSent) { obs.disconnect(); return; }
      if (window.__ppaExtractLock !== TOKEN) { obs.disconnect(); return; }
      send(false);
    });
    obs.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  } catch (e) {}

  var delays = [400, 1000, 2000, 3200, 5000, 7500, 10000, 14000, 18000, 24000, 30000, 36000, 42000];
  for (var di = 0; di < delays.length; di++) {
    (function(ms, last) {
      setTimeout(function(){ send(!!last); }, ms);
    })(delays[di], di === delays.length - 1);
  }
  true;
})();
`;

const NUDGE_JS = `
(function(){
  try {
    if (window.__ppaExtractSent) { true; return; }
    if (typeof window.__ppaSend === 'function') {
      window.__ppaSend(false);
    } else if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ ok: true, ping: true, needInject: true, href: location.href }));
    }
  } catch (e) {}
  true;
})();
`;

const FORCE_JS = `
(function(){
  function parseMoney(raw) {
    if (raw == null) return null;
    if (typeof raw === 'number') return isFinite(raw) && raw >= 50 ? raw : null;
    var s = String(raw).replace(/\\s/g, '').replace(/[₺TL]/gi, '');
    if (!s) return null;
    if (s.indexOf(',') >= 0) s = s.replace(/\\./g, '').replace(',', '.');
    else if (/^\\d{1,3}(\\.\\d{3})+$/.test(s)) s = s.replace(/\\./g, '');
    var n = Number(s);
    return isFinite(n) && n >= 50 ? n : null;
  }
  function finishForce() {
    try {
      if (typeof window.__ppaSend === 'function') { window.__ppaSend(true); return; }
      var hm = window.__ppaHmApi || {};
      var hb = window.__ppaHbApi || {};
      var title = hm.title || hb.title || (document.title || '').replace(/\\s+Fiyatı\\s*$/i, '').trim() || null;
      var price = hm.price || hb.price || null;
      window.ReactNativeWebView.postMessage(JSON.stringify({
        ok: true,
        final: true,
        hmApi: !!(hm.price || hm.title),
        title: title,
        price: price,
        sellerName: hm.sellerName || hb.sellerName || null,
        href: location.href,
        bodyLen: document.body ? document.body.innerText.length : 0,
        viaApi: !!(price)
      }));
    } catch (e) {}
  }
  try {
    var skuMatch = (location.href || '').match(/-(?:p|pm)-([A-Za-z0-9]+)/i);
    if (skuMatch && /hepsiburada/i.test(location.hostname || '') && !(window.__ppaHbApi && window.__ppaHbApi.price)) {
      fetch('/api/v1/product/listings/' + encodeURIComponent(skuMatch[1]), {
        credentials: 'include',
        headers: { Accept: 'application/json' }
      }).then(function(r) { return r.ok ? r.json() : null; }).then(function(json) {
        var listing = json && json.data && json.data.listings && json.data.listings[0];
        if (listing) {
          var price = listing.price && listing.price.value;
          if (price == null && listing.prices && listing.prices[0]) price = listing.prices[0].value;
          var pn = parseMoney(price);
          if (pn) {
            window.__ppaHbApi = {
              price: pn,
              sellerName: listing.merchantName || 'Hepsiburada'
            };
          }
        }
        finishForce();
      }).catch(function() { finishForce(); });
      true; return;
    }
    finishForce();
  } catch (e) { finishForce(); }
  true;
})();
`;

const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';

interface Props {
  url: string;
  requestSeq: number;
  timeoutMs?: number;
  visible?: boolean;
  onResult: (
    preview: ExtractedProductPreview | null,
    requestSeq: number,
    url: string,
  ) => void;
}

export function ProductPageScraper({
  url,
  requestSeq,
  timeoutMs = 28_000,
  visible = false,
  onResult,
}: Props): React.JSX.Element | null {
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  const urlRef = useRef(url);
  urlRef.current = url;
  const seqRef = useRef(requestSeq);
  seqRef.current = requestSeq;
  const done = useRef(false);
  const cancelled = useRef(false);
  const navigatedToProduct = useRef(false);
  const productDocReady = useRef(false);
  const webRef = useRef<{ injectJavaScript?: (js: string) => void } | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const isHb = /hepsiburada\.com/i.test(url);
  const isHm = /hm\.com/i.test(url);
  // H&M WebView never hydrates (Akamai empty shell) — AddProduct uses native API only.
  // Keep HB warm-up; do not warm-up/navigate for H&M (was replacing into index.html).
  const needsWarmup = isHb;

  const finish = useCallback((preview: ExtractedProductPreview | null) => {
    if (done.current || cancelled.current) return;
    done.current = true;
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    for (const t of timerRef.current) clearTimeout(t);
    timerRef.current = [];
    onResultRef.current(preview, seqRef.current, urlRef.current);
  }, []);

  const injectExtract = useCallback((reason: string) => {
    if (done.current || cancelled.current) return;
    console.warn('[ProductPageScraper] extract inject', reason, url);
    try {
      webRef.current?.injectJavaScript?.(EXTRACT_JS);
    } catch (e) {
      console.warn('[ProductPageScraper] inject failed', e);
    }
  }, [url]);

  const navigateToProduct = useCallback(() => {
    if (done.current || cancelled.current || navigatedToProduct.current) return;
    // Never navigate to homepage / non-PDP — that looped H&M into index.html + 403.
    if (
      !/hepsiburada\.com\/.*-(?:p|pm)-/i.test(url) &&
      !/hm\.com\/.*productpage\.\d+/i.test(url)
    ) {
      console.warn('[ProductPageScraper] skip navigate — not a product URL', url);
      return;
    }
    navigatedToProduct.current = true;
    productDocReady.current = false;
    const target = JSON.stringify(url);
    console.warn('[ProductPageScraper] navigate to product', url);
    webRef.current?.injectJavaScript?.(
      `try{window.location.replace(${target});}catch(e){window.location.href=${target};} true;`,
    );
  }, [url]);

  useEffect(() => {
    done.current = false;
    cancelled.current = false;
    navigatedToProduct.current = false;
    productDocReady.current = false;
    if (!isWebViewAvailable()) {
      console.warn('[ProductPageScraper] WebView native module missing — rebuild the app');
      finish(null);
      return;
    }
    // Periodic nudge after product is up; if script wiped, needInject reinjects
    for (const ms of [3000, 6000, 10000, 15000, 22000, 30000, 38000]) {
      timerRef.current.push(
        setTimeout(() => {
          if (done.current || cancelled.current || !productDocReady.current) return;
          try {
            webRef.current?.injectJavaScript?.(NUDGE_JS);
          } catch {
            // ignore
          }
        }, ms),
      );
    }
    timeoutRef.current = setTimeout(() => {
      console.warn('[ProductPageScraper] timeout — force extract', url);
      try {
        // Always reinject then force — prior session may have been wiped by redirect
        webRef.current?.injectJavaScript?.(EXTRACT_JS);
        setTimeout(() => {
          try {
            webRef.current?.injectJavaScript?.(FORCE_JS);
          } catch {
            // ignore
          }
        }, 500);
      } catch {
        // ignore
      }
      setTimeout(() => {
        if (!done.current) {
          console.warn('[ProductPageScraper] timeout', url);
          finish(null);
        }
      }, 2200);
    }, Math.max(0, timeoutMs - 2200));
    return () => {
      cancelled.current = true;
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      for (const t of timerRef.current) clearTimeout(t);
      timerRef.current = [];
    };
  }, [url, requestSeq, timeoutMs, finish]);

  if (!isWebViewAvailable()) {
    return null;
  }

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { WebView } = require('react-native-webview') as typeof import('react-native-webview');

  const onMessage = (event: { nativeEvent: { data: string } }) => {
    if (cancelled.current || done.current) return;
    try {
      const payload = JSON.parse(event.nativeEvent.data) as {
        ok?: boolean;
        ping?: boolean;
        needInject?: boolean;
        hbApi?: boolean;
        mangoApi?: boolean;
        hmApi?: boolean;
        final?: boolean;
        warmup?: boolean;
        captcha?: boolean;
        viaApi?: boolean;
        title?: string | null;
        price?: number | null;
        imageUrl?: string | null;
        sellerName?: string | null;
        hasPriceNode?: boolean;
        bodyLen?: number;
        href?: string;
        product?: boolean;
        error?: string;
      };
      if (payload.ping) {
        console.warn('[ProductPageScraper] ping', {
          href: payload.href?.slice?.(0, 80),
          product: payload.product,
          bodyLen: payload.bodyLen,
          hasPriceNode: payload.hasPriceNode,
          needInject: payload.needInject,
          hbApi: payload.hbApi,
          mangoApi: payload.mangoApi,
          hmApi: payload.hmApi,
          price: payload.price,
          title: payload.title?.slice?.(0, 48),
          error: payload.error,
        });
        // H&M API ping often has name+price while DOM is still Access Denied
        if (
          payload.hmApi &&
          payload.price != null &&
          payload.price > 0 &&
          payload.title &&
          String(payload.title).trim().length >= 3
        ) {
          finish({
            title: String(payload.title).trim(),
            sellerName: 'H&M',
            price: { amount: payload.price, currency: 'TRY' },
          });
          return;
        }
        if (payload.needInject && productDocReady.current) {
          injectExtract('needInject');
        }
        return;
      }
      if (payload.warmup) return;
      console.warn('[ProductPageScraper] message', {
        price: payload.price,
        title: payload.title?.slice?.(0, 48),
        captcha: payload.captcha,
        final: payload.final,
        viaApi: payload.viaApi,
        hasPriceNode: payload.hasPriceNode,
        bodyLen: payload.bodyLen,
      });
      if (!payload.ok) {
        if (payload.final) finish(null);
        return;
      }
      if (payload.price != null && payload.price > 0) {
        finish({
          title: payload.title ?? undefined,
          imageUrl: payload.imageUrl ?? undefined,
          sellerName: payload.sellerName ?? undefined,
          price: { amount: payload.price, currency: 'TRY' },
        });
        return;
      }
      if (payload.final) {
        finish(
          payload.title
            ? {
                title: payload.title,
                imageUrl: payload.imageUrl ?? undefined,
                sellerName: payload.sellerName ?? undefined,
              }
            : null,
        );
      }
    } catch (e) {
      console.warn('[ProductPageScraper] message parse failed', e);
    }
  };

  const isProductUrl = (u: string) =>
    /hepsiburada\.com\/.*-(?:p|pm)-/i.test(u) ||
    /teknosa\.com\/.*-p-\d+/i.test(u) ||
    /zara\.com\/.*-p\d+/i.test(u) ||
    /mango\.com\/.*\/p\/.*\/\d{6,}\//i.test(u) ||
    /hm\.com\/.*productpage\.\d+/i.test(u) ||
    /\/(?:dp|gp\/product)\//i.test(u);

  const isWarmupHomeUrl = (u: string) => {
    try {
      const parsed = new URL(u);
      const path = parsed.pathname.replace(/\/+$/, '') || '/';
      if (/hepsiburada\.com$/i.test(parsed.hostname)) {
        return path === '/' || path === '';
      }
      if (/hm\.com$/i.test(parsed.hostname)) {
        return (
          path === '/' ||
          path === '/tr_tr' ||
          /\/tr_tr\/index\.html$/i.test(parsed.pathname)
        );
      }
      return false;
    } catch {
      const bare = u.replace(/[?#].*$/, '');
      return (
        /hepsiburada\.com\/?$/i.test(bare) ||
        /hm\.com\/(tr_tr\/?)?(index\.html)?$/i.test(bare)
      );
    }
  };

  const initialUri = isHb ? 'https://www.hepsiburada.com/' : url;

  const referer = isHm
    ? 'https://www2.hm.com/tr_tr/index.html'
    : 'https://www.hepsiburada.com/';

  return (
    <View
      style={visible ? styles.hostVisible : styles.hostHidden}
      pointerEvents={visible ? 'auto' : 'none'}
      collapsable={false}
    >
      <WebView
        key={`wv-${requestSeq}`}
        ref={webRef as never}
        source={{
          uri: initialUri,
          headers: {
            'Accept-Language': 'tr-TR,tr;q=0.9',
            Referer: referer,
          },
        }}
        style={visible ? styles.webviewVisible : styles.webviewHidden}
        injectedJavaScript={EXTRACT_JS}
        injectedJavaScriptBeforeContentLoaded={`
          (function(){
            try {
              Object.defineProperty(navigator, 'webdriver', { get: function() { return undefined; } });
            } catch (e) {}
            true;
          })();
        `}
        onLoadStart={(e) => {
          const u = e.nativeEvent?.url ?? '';
          console.warn('[ProductPageScraper] load start', u);
          if (isProductUrl(u)) {
            // New document — previous extract world is gone
            productDocReady.current = false;
          }
        }}
        onLoadEnd={(e) => {
          const u = e.nativeEvent?.url ?? '';
          console.warn('[ProductPageScraper] load end', u);
          if (needsWarmup && isWarmupHomeUrl(u) && !navigatedToProduct.current) {
            timerRef.current.push(
              setTimeout(() => {
                try {
                  webRef.current?.injectJavaScript?.(
                    `(function(){try{var b=document.querySelector('[id="cookies.button.acceptAll"]')||[...document.querySelectorAll('button')].find(function(x){return /TÜMÜNÜ KABUL ET|Tümünü kabul et|Accept All/i.test((x.innerText||'').trim());});if(b)b.click();}catch(e){}true;})();`,
                  );
                } catch {
                  // ignore
                }
                timerRef.current.push(setTimeout(navigateToProduct, 700));
              }, 400),
            );
            return;
          }
          if (isProductUrl(u) || !needsWarmup) {
            productDocReady.current = true;
            // Backup if injectedJavaScript did not run (some Android builds)
            injectExtract('loadEnd');
          }
        }}
        onLoadProgress={(e) => {
          const { progress, url: progUrl } = e.nativeEvent;
          // Only after substantial load — early inject was wiped by redirects
          if (progress >= 0.85 && isProductUrl(progUrl) && !productDocReady.current) {
            productDocReady.current = true;
            injectExtract('progress');
          }
        }}
        onNavigationStateChange={(nav) => {
          if (nav.loading) return;
          if (isProductUrl(nav.url) && !productDocReady.current) {
            productDocReady.current = true;
            injectExtract('nav');
          }
        }}
        onError={(e) => {
          console.warn(
            '[ProductPageScraper] onError',
            e.nativeEvent?.description,
            url,
          );
        }}
        onHttpError={(e) => {
          const code = e.nativeEvent?.statusCode ?? 0;
          console.warn('[ProductPageScraper] http', code, url);
          if (code === 404 || code === 410) finish(null);
        }}
        onMessage={onMessage}
        javaScriptEnabled
        domStorageEnabled
        thirdPartyCookiesEnabled
        sharedCookiesEnabled
        setSupportMultipleWindows={false}
        originWhitelist={['https://*', 'http://*']}
        cacheEnabled
        androidLayerType="hardware"
        mixedContentMode="always"
        userAgent={DESKTOP_UA}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hostHidden: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: 390,
    height: 700,
    opacity: 0.03,
    overflow: 'hidden',
  },
  webviewHidden: {
    width: 390,
    height: 700,
    backgroundColor: '#fff',
  },
  hostVisible: {
    width: '100%',
    height: 280,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#fff',
  },
  webviewVisible: {
    width: '100%',
    height: 280,
    backgroundColor: '#fff',
  },
});
