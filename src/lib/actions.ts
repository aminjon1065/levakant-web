'use client';

import { favList, get, set, type Want } from './store';

/** Pre-select enquiry options: WhatsApp as the method, what to send. */
export function preFill(o: { whatsapp?: boolean; wants?: Want[] }) {
  const s = get();
  set({
    fMethod: o.whatsapp ? 'whatsapp' : s.fMethod,
    fWants: [...new Set([...s.fWants, ...(o.wants || [])])],
  });
}

export function focusLater(id: string) {
  setTimeout(() => document.getElementById(id)?.focus(), 60);
}

/** Add a layout to the saved list (it goes into the enquiry). */
export function withFav(id: string) {
  const favs = favList(get().fav);
  return (favs.includes(id) ? favs : favs.concat([id])).join('|');
}

/** "Записаться на видеозвонок" */
export const askVideo = () => {
  set({ sent: false });
  preFill({ whatsapp: true, wants: ['video'] });
};

/** "Узнать условия аренды и продажи" */
export const askCom = () => set({ favCom: true, sent: false });
