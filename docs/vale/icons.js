const log = (x, y) =>
  `<g transform="translate(${x} ${y}) rotate(-31)"><rect x="0" y="-6" width="23" height="12" rx="3" fill="#aa5326"/><path d="M1 3h20v2H1" fill="#773719" stroke="none"/><path d="M3-3h17" stroke="#f59d4e"/><ellipse rx="5" ry="6" fill="#ffce76"/><ellipse rx="2.1" ry="3" fill="none" stroke="#ad5d27"/></g>`
const coin = (x, y) =>
  `<g transform="translate(${x} ${y})"><path d="M-11 0v5c0 6 22 6 22 0V0" fill="#dc8821"/><ellipse rx="11" ry="4.3" fill="#ffdc51"/><path d="M-7 0q6-4 14 0" stroke="#fffaab" fill="none"/></g>`
const home = (x, y, k) =>
  `<g transform="translate(${x} ${y}) scale(${k})"><path fill="#ffe5a7" d="M-13 0V-16L0-28 13-16V0Z"/><path fill="#c38544" d="M3 0v-17l10 2V0"/><path fill="#dd5323" d="M-17-15-3-31h14l10 16H6l-9-10-10 13Z"/><path d="M-16-16-3-30h14" stroke="#ffa94a" fill="none"/><path d="M-6 0v-10h6V0M6-9h4v5H6" fill="#7e3c24"/></g>`
const icons = {
  crest:
    '<path fill="#ffd46a" d="M4 6 24 1 44 6v18Q44 39 24 47 4 39 4 24Z"/><path d="M7 9 24 5 41 9v15q0 12-17 19Q7 36 7 24Z" fill="#165573"/><path d="M9 29 18 14l5 8L30 10l10 17-11-9-6 10-5-7Z" stroke="none" fill="#fff2c2"/><path d="M10 28q13 6 28-2L24 40Z" fill="#238681" stroke="none"/><path d="m23 17-8 12h4l-6 6h21l-6-6h4Z" fill="#ffcc5d"/>',
  wood: log(11, 37) + log(23, 40) + log(16, 28),
  stone:
    '<path d="M4 31 10 17 20 9l13 3 8 15-11 9-17 2Z" fill="#80858e"/><path fill="#d2dae2" d="m10 17 10-8 13 3-10 11-11 1Z"/><path fill="#a2afbb" d="M4 31 10 17l13 6-5 12Z"/><path fill="#687182" d="m19 37 6-13 12-3 8 13-9 5Z"/><path fill="#b9c9d2" d="m25 24 12-3-6 9Z"/>',
  food: '<g transform="rotate(-32 24 24)"><rect x="2" y="12" width="44" height="26" rx="13" fill="#b75b21"/><rect x="3" y="10" width="42" height="23" rx="12" fill="#f3a332"/><path d="M15 12q-5 4-2 12m12-13q-6 6-3 14m13-12q-6 5-4 12" stroke="#a95728" fill="none" stroke-width="4"/><path d="M12 12q-4 5-2 10m12-11q-5 5-3 13m13-12q-5 6-4 11" stroke="#ffe48c" fill="none" stroke-width="3"/></g>',
  gold:
    coin(15, 32) +
    coin(15, 26) +
    coin(15, 20) +
    coin(15, 14) +
    '<circle cx="32" cy="28" r="13" fill="#ffdc4c"/><circle cx="32" cy="28" r="9" stroke="#c8761d" fill="#ffb623"/><path fill="#fff684" stroke="none" d="M32 20l5 8-5 7-5-7Z"/>',
  people:
    '<path d="M21 39q0-15 12-16 13 0 13 16" fill="#6ba492"/><circle cx="34" cy="17" r="8" fill="#efb467"/><path d="M2 41q0-17 14-17t15 17Z" fill="#5babc9"/><circle cx="16" cy="15" r="10" fill="#ffce89"/><path fill="#a45428" d="M6 17Q4 1 20 5l7 6q-8 0-12-2-2 6-9 8"/><path fill="#ffe3a3" d="m11 26 5 9 6-9"/>',
  village: home(30, 34, 0.81) + home(15, 42, 0.92),
  build:
    '<g transform="rotate(41 24 24)"><path d="M21 11h7l1 32q-5 4-10 0Z" fill="#9b4f20"/><path d="M21 18h4v24h-4Z" fill="#e69940" stroke="none"/><path d="M19 38h10v5H19ZM7 5h10v16H7ZM17 7h15l10 9-12-1-3 4H17" fill="#d5dde0"/><path d="M9 7h6v5H9ZM18 8h13l5 4H18" stroke="none" fill="white"/><path d="M9 16h6v4H9Zm9-2h10l-2 4h-8" fill="#7c909c" stroke="none"/><path fill="#f5b634" d="M18 20h12v5H18Z"/></g>',
  market:
    '<path fill="#b57131" d="m7 42 2-23h30l2 23Z"/><path d="M11 22h26v12H11Z" fill="#673920"/><path d="M6 33h36v4H6Z" fill="#feb449"/><path d="M2 18 10 6h28l8 12v4q-5 6-9 0-4 6-9 0-4 6-8 0-5 6-9 0-4 6-9 0Z" fill="#db4727"/><path d="M11 18 16 7h6l-2 11v4q-5 6-9 0Zm17 0L26 7h6l5 11v4q-4 6-9 0Z" fill="#ffedbd"/><path d="M3 18h42" stroke="#883622"/><circle cx="16" cy="30" r="3" fill="#92c347"/><circle cx="30" cy="30" r="3" fill="#ffc339"/>',
  trips:
    '<circle cx="24" cy="24" r="21" fill="#ea9e31"/><circle cx="24" cy="24" r="17" fill="#22556a" stroke="#ffe38b"/><path d="M24 7v34M7 24h34" stroke="#7ab5bb"/><path d="M35 9 29 27 13 39 19 21Z" fill="#fff4cc"/><path d="M35 9 29 27 19 21Z" fill="#fb5533"/><circle cx="24" cy="24" r="3" fill="#fcc85a"/>',
  journal:
    '<path fill="#783322" d="m5 11 15-6 22 5v31l-22-4-15 5Z"/><path fill="#f6ce84" d="M5 8q10-4 19 3 9-7 19-3v29q-11-2-19 4-7-6-19-3Z"/><path fill="#fff0bd" d="M7 5q9-2 17 6 8-8 17-6v29q-9-1-17 7-8-7-17-6Z"/><path stroke="#b37d49" fill="none" d="M24 12v27M10 14l10 3m-10 3 10 3m-10 3 10 3m8-12 10-3m-10 9 10-3m-10 9 10-3"/><path d="M30 7 35 5v17l-3-3-2 4Z" fill="#c03f22"/>',
  sun: '<path d="M24 2v7m0 30v7M2 24h7m30 0h7M8 8l5 5m22 22 5 5M8 40l5-5m22-22 5-5" stroke="#ffda59" stroke-width="3"/><circle cx="24" cy="24" r="12" fill="#ffca37" stroke="#ffec88"/>',
  moon: '<path d="M29 4q-12 28 15 26A21 21 0 1 1 29 4" fill="#f8eabd"/>',
  plank:
    '<path fill="#ce8241" d="M3 24 32 5l13 8v14L16 44 3 37Z"/><path d="m3 24 13 7 29-18-13-8Z" fill="#ffca75"/><path d="M16 31v13M3 31l13 7 29-18" fill="none"/>',
  glass:
    '<path d="M24 2 41 16 31 39 19 46 7 26 10 13Z" fill="#2b9ecf"/><path fill="#affaff" d="M24 2 10 13 7 26l12-4Z"/><path fill="#60ddf9" d="M24 2 41 16l-22 6 1 21-8-18Z"/>',
  gear: '<g stroke="currentColor" fill="none" stroke-width="4"><circle cx="24" cy="24" r="6"/><path d="m20 3 8 0 1 6 5 2 5-3 4 7-5 4 1 6 5 3-3 8-6-1-5 4-1 6h-9l-2-6-5-3-6 1-3-8 5-4v-6l-4-4 4-7 5 3 5-2Z"/></g>',
  sound:
    '<path fill="currentColor" stroke="none" d="M5 17h8L24 7v34L13 31H5Z"/><path d="M30 16q8 8 0 16m6-22q14 14 0 28" stroke="currentColor" stroke-width="4" fill="none"/>',
  mute: '<path fill="currentColor" stroke="none" d="M5 17h8L24 7v34L13 31H5Z"/><path d="m31 18 12 12m0-12L31 30" stroke="currentColor" stroke-width="4"/>',
  focus:
    '<g stroke="currentColor" fill="none" stroke-width="3.5"><circle cx="24" cy="24" r="14"/><path d="M24 3V14M24 34V45M3 24H14M34 24H45"/></g>',
  pause: '<path fill="currentColor" stroke="none" d="M10 8h10v32H10zm18 0h10v32H28Z"/>',
  play: '<path fill="currentColor" stroke="none" d="M12 6v36l29-18Z"/>',
}
icons.tool = icons.build
icons.ore = icons.stone.replace('#b9c9d2', '#e67f43').replace('#d2dae2', '#e59658')
export const icon = (k) =>
  `<svg aria-hidden="true" viewBox="0 0 48 48" stroke="#5b321e" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">${icons[k] || icons.crest}</svg>`
