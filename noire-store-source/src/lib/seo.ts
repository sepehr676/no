import { useEffect } from 'react';

export interface SeoConfig {
  title: string;
  description: string;
  canonicalPath?: string;
  ogType?: 'website' | 'product' | 'article';
  ogImage?: string;
  robots?: 'index, follow' | 'noindex, nofollow';
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>> | null;
}

const DEFAULT_OG_IMAGE = '/src/assets/images/hero_female_model_1796633058293.jpg';

function upsertMeta(attrName: 'name' | 'property', attrValue: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function useSeo({
  title,
  description,
  canonicalPath,
  ogType = 'website',
  ogImage,
  robots = 'index, follow',
  jsonLd,
}: SeoConfig) {
  const jsonLdString = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    const origin = window.location.origin;
    const path = canonicalPath ?? window.location.pathname;
    const cleanPath = path === '/' ? '/' : path.replace(/\/+$/, '');
    const canonicalUrl = `${origin}${cleanPath}`;
    const rawImg = ogImage || DEFAULT_OG_IMAGE;
    const absoluteImg = rawImg.startsWith('http') ? rawImg : `${origin}${rawImg.startsWith('/') ? rawImg : `/${rawImg}`}`;

    document.title = title;
    upsertMeta('name', 'description', description);
    upsertMeta('name', 'robots', robots);
    upsertLink('canonical', canonicalUrl);

    upsertMeta('property', 'og:type', ogType === 'product' ? 'product' : ogType);
    upsertMeta('property', 'og:site_name', 'نوآره | NOIRÉ');
    upsertMeta('property', 'og:locale', 'fa_IR');
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', absoluteImg);

    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', absoluteImg);

    const existingScript = document.getElementById('noire-jsonld');
    if (jsonLdString) {
      let scriptEl = existingScript as HTMLScriptElement | null;
      if (!scriptEl) {
        scriptEl = document.createElement('script');
        scriptEl.id = 'noire-jsonld';
        scriptEl.type = 'application/ld+json';
        document.head.appendChild(scriptEl);
      }
      scriptEl.textContent = jsonLdString;
    } else if (existingScript) {
      existingScript.remove();
    }
  }, [title, description, canonicalPath, ogType, ogImage, robots, jsonLdString]);
}
