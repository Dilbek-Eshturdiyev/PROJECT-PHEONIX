// Pricing page (#narxlar): monthly / yearly switch, which plan is yours right now, and which plan the
// buy buttons carry over to the payment page.
import { onLangChange, t } from './i18n.js';
import { onPlanChange, planId } from './plan.js';

export const BUY_KEY = 'phoenix_buy';

export function initPricing() {
  const root = document.querySelector('[data-view=narxlar]');
  let period = 'm';
  const label = (a, key) => { const s = a.querySelector('span'); s.dataset.i18n = key; s.textContent = t(key); };
  const paint = () => {
    root.querySelectorAll('[data-period]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.period === period)));
    root.querySelectorAll('[data-price-m]').forEach(el => { el.textContent = el.dataset[period === 'm' ? 'priceM' : 'priceY']; });
    root.querySelectorAll('[data-per]').forEach(el => { el.textContent = t(period === 'm' ? 'pr.perM' : 'pr.perY'); });
    const plan = planId();
    root.querySelectorAll('[data-plan-now]').forEach(el => { el.hidden = el.dataset.planNow !== plan; });
    const pro = root.querySelector('#pr-buy'), ultra = root.querySelector('#pr-buy-u');
    label(pro, plan === 'ultra' ? 'pr.inUltra' : plan === 'pro' ? 'pr.active' : 'pr.buy');
    label(ultra, plan === 'ultra' ? 'pr.activeU' : 'pr.buyU');
    pro.toggleAttribute('data-owned', plan !== 'free');
    ultra.toggleAttribute('data-owned', plan === 'ultra');
  };
  root.querySelectorAll('[data-period]').forEach(b => b.addEventListener('click', () => { period = b.dataset.period; paint(); }));
  // a buy button tells the payment page which plan to open with
  root.querySelectorAll('[data-buy]').forEach(a => a.addEventListener('click', () => { try { sessionStorage.setItem(BUY_KEY, a.dataset.buy); } catch (e) {} }));
  document.querySelector('#acct-upgrade')?.addEventListener('click', e => { try { sessionStorage.setItem(BUY_KEY, e.currentTarget.dataset.buy || 'pro'); } catch (er) {} });
  // phone: the plans swipe sideways; the dots under them show which one is in view
  const row = root.querySelector('.pr-plans'), dots = root.querySelectorAll('#pr-swipe i');
  row?.addEventListener('scroll', () => {
    const max = row.scrollWidth - row.clientWidth;
    const i = max > 0 ? Math.round(row.scrollLeft / max * (dots.length - 1)) : 0;
    dots.forEach((d, k) => d.classList.toggle('on', k === i));
  }, { passive: true });
  onLangChange(paint);
  onPlanChange(paint);
  paint();
  return { enter: paint };
}
