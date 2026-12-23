/**
 * Site feature switches.
 *
 * SHOW_VTS: the JSAN VTS (Vehicle Tracking System) product is hidden from the site.
 * Its page, data and components stay in the codebase; every place that shows VTS checks
 * this flag. To bring it back:
 *   1. set SHOW_VTS to true;
 *   2. remove the two "Hidden while SHOW_VTS is false" redirects in redirects.config.mjs;
 *   3. restore the two VTS <url> entries noted in comments in public/sitemap.xml.
 */
export const SHOW_VTS = false
