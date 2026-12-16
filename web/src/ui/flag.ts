/** Country flags as images (flag emoji do not render on Windows). Flags: flag-icons, MIT. */
import { h } from '../lib/dom';

export function flagImg(code: string, cls = 'flag'): HTMLImageElement {
  return h('img', {
    class: cls,
    src: `${import.meta.env.BASE_URL}flags/${code.toLowerCase()}.svg`,
    alt: '',
    width: '24',
    height: '18',
    loading: 'lazy',
    decoding: 'async',
  }) ;
}
