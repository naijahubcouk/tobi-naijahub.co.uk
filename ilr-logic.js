/*
 * 🧮 Auntie Tobi ILR checker — the rules logic (used by /ilr-checker and by tests/ilrlogic.test.js).
 * Skilled Worker settlement as changed by HC 791 (laid 10 December 2026, in force 27 January 2027):
 *  · SW 21.1  5 years where SW 23A.3 applies, otherwise 10 years.
 *  · SW 23A.3 Row A care workers (6135/6136): £25,000 salary + £25,000 earned in the last 12 months;
 *             Row B Table 3/3a health & education jobs: £25,000 salary;   Rows C/D: £50,271.
 *  · SW 21.2  Rows A/B need permission from an application made before 12 May 2025 …
 *  · SW 21.3  … unless the whole 5 years is Skilled Worker permission in Table 3 jobs (then no one-off limit either).
 *  · SW 19.2(e) one-off route: no Skilled Worker settlement refusal on an application made on/after 27 Jan 2027, and apply
 *             (1) within 28 days of completing 5 years, or (2) if completed during permission held on 27 Jan 2027, by its expiry,
 *             or (3) if completed on/before 27 Jan 2027, by the expiry of the permission held on that date.
 *  · Applications made before 27 January 2027 are decided under the rules in force on 26 January 2027.
 *  · Earliest application: 28 days before the qualifying period is complete (Appendix Continuous Residence).
 * This gives estimates only. It never confirms eligibility.
 */
(function (root) {
  'use strict';
  var DAY = 864e5;
  var CUT = Date.UTC(2027, 0, 27);          // 27 January 2027 — new rules
  var LAST_OLD = Date.UTC(2027, 0, 26);     // 26 January 2027 — last day to apply under the old rules
  var MAY25 = Date.UTC(2025, 4, 12);        // 12 May 2025

  function d(s) { if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null; var p = s.split('-'); var t = Date.UTC(+p[0], +p[1] - 1, +p[2]); var x = new Date(t); return x.getUTCMonth() === +p[1] - 1 ? t : null; }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  function addDays(t, n) { return t + n * DAY; }
  // n years on: 29 Feb → 1 Mar in a non-leap year (the later date, so the "earliest" date is never too early).
  function addYears(t, n) { var x = new Date(t), y = x.getUTCFullYear() + n, m = x.getUTCMonth(), dd = x.getUTCDate(); var r = Date.UTC(y, m, dd); return new Date(r).getUTCMonth() !== m ? Date.UTC(y, m + 1, 1) : r; }
  function isLeapDay(t) { var x = new Date(t); return x.getUTCMonth() === 1 && x.getUTCDate() === 29; }

  /*
   * a = {
   *   visa: 'sw' | 'dep' | 'other',
   *   start: 'YYYY-MM-DD' | 'unsure',              first qualifying Skilled Worker/Tier 2 permission started
   *   absence: 'ok' | 'over' | 'unsure',            more than 180 days outside the UK in any 12 months?
   *   job: 'care' | 'pub' | 'he' | 'other',
   *   pubAll: 'yes' | 'no' | 'unsure',              whole 5 years in Table 3 (degree-level public service) jobs?
   *   appDate: 'before' | 'after' | 'unsure',       first Skilled Worker application before 12 May 2025?
   *   salary: 'lt25' | 'mid' | 'high' | 'unsure',   < £25,000 · £25,000–£50,270 · £50,271+
   *   earn25: 'yes' | 'no' | 'unsure',              care workers: £25,000 earned from the sponsor in the last 12 months?
   *   refused: 'no' | 'yes' | 'unsure',             Skilled Worker settlement refused on an application made on/after 27 Jan 2027?
   *   exp27: 'YYYY-MM-DD' | 'unsure' | '',          expiry of the permission held on 27 January 2027 ('' = not asked / not held)
   *   expNow: 'YYYY-MM-DD' | 'unsure'               current visa expiry
   * }
   * today: ms (UTC midnight)
   */
  function assess(a, today) {
    a = a || {}; today = today == null ? (function () { var n = new Date(); return Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()); })() : today;
    var R = { visa: a.visa, warnings: [], missing: [], notes: [] };
    if (a.visa === 'dep' || a.visa === 'other') { R.outside = a.visa; return R; }
    var st = d(a.start);
    if (!st) { R.missing.push('start'); }
    var five = st ? addYears(st, 5) : null, ten = st ? addYears(st, 10) : null;
    if (st) {
      R.dates = { start: iso(st), five: iso(five), early5: iso(addDays(five, -28)), ten: iso(ten), early10: iso(addDays(ten, -28)) };
      if (isLeapDay(st)) R.notes.push('leap');
    }
    var expNow = d(a.expNow), exp27 = d(a.exp27);

    // ── old rules (applications made before 27 January 2027) ──
    if (st && addDays(five, -28) <= LAST_OLD && today <= LAST_OLD) {
      R.old = { from: iso(Math.max(addDays(five, -28), today)), to: iso(LAST_OLD) };
    }

    // ── which 5-year row, if any ──
    var sal25 = a.salary === 'mid' || a.salary === 'high', route = null, why = '';
    var table3All = a.job === 'pub' && a.pubAll === 'yes';
    if (table3All && sal25) { route = 'pub'; why = 'sw21.3'; }
    else if (a.job === 'care' && a.appDate === 'before' && sal25 && a.earn25 === 'yes') { route = 'care'; why = 'rowA'; }
    else if ((a.job === 'he' || (a.job === 'pub' && a.pubAll !== 'yes')) && a.appDate === 'before' && sal25) { route = 'trans'; why = 'rowB'; }
    else if (a.salary === 'high') { route = 'high'; why = 'rowCD'; }

    // what we still need to know before we can say "likely 10 years"
    if (!route) {
      if (a.salary === 'unsure') R.missing.push('salary');
      if ((a.job === 'care' || a.job === 'he' || (a.job === 'pub' && a.pubAll !== 'yes')) && a.appDate === 'unsure' && a.salary !== 'lt25') R.missing.push('appDate');
      if (a.job === 'pub' && a.pubAll === 'unsure') R.missing.push('pubAll');
      if (a.job === 'care' && a.appDate === 'before' && sal25 && a.earn25 === 'unsure') R.missing.push('earn25');
    }
    var oneOff = route && route !== 'pub';
    if (oneOff && a.refused === 'yes') { R.barred = route; route = null; }
    if (oneOff && a.refused === 'unsure') R.missing.push('refused');

    R.five = { route: route, why: why, oneOff: !!(route && route !== 'pub') };
    if (R.missing.length && !route) R.five.status = 'unknown';
    else R.five.status = route ? 'likely' : 'no';

    // ── 5-year latest date ──
    if (st && route) {
      if (route === 'pub') {
        R.five.latest = expNow ? iso(expNow) : null; R.five.latestWhy = 'visa';   // SW 21.3: no one-off time limit — keep your visa valid
      } else {
        var opts = [{ t: addDays(five, 28), why: '28days' }];
        if (five <= CUT) {   // (3) completed on or before 27 January 2027
          if (exp27) opts.push({ t: exp27, why: 'held27' }); else if (a.exp27 === 'unsure') R.missing.push('exp27');
        } else if (exp27 && five <= exp27) {   // (2) completed during the permission held on 27 January 2027
          opts.push({ t: exp27, why: 'during27' });
        } else if (a.exp27 === 'unsure' && st <= CUT) { R.missing.push('exp27'); }
        var best = opts.reduce(function (x, y) { return y.t > x.t ? y : x; });
        R.five.latest = iso(best.t); R.five.latestWhy = best.why;
        if (expNow && best.why === '28days' && expNow < best.t && expNow >= addDays(five, -28)) { R.five.latest = iso(expNow); R.five.latestWhy = 'visaFirst'; }   // your visa ends first: apply before it does
        if (R.missing.indexOf('exp27') >= 0) R.five.status = 'unknown';
      }
      var late = d(R.five.latest);
      if (late && late < today) R.warnings.push('deadlinePassed');
      else if (late && late - today <= 60 * DAY) R.warnings.push('deadlineSoon');
    }

    // ── visa runs out before the earliest date ──
    // (on the 10-year route extending along the way is normal, so only the 5-year case is flagged)
    if (st && expNow && (route || R.five.status === 'unknown') && expNow < addDays(five, -28)) R.warnings.push('visaBefore');
    if (a.absence === 'over') R.warnings.push('absence');
    if (a.absence === 'unsure') R.notes.push('absenceCheck');
    if (a.refused === 'yes') R.warnings.push(R.barred ? 'refusedBarred' : 'refused');
    return R;
  }

  var api = { assess: assess, addYears: addYears, addDays: addDays, d: d, iso: iso, CUT: CUT, LAST_OLD: LAST_OLD, MAY25: MAY25 };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.ILR = api;
})(this);
