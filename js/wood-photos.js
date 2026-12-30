// Photographed woods. id -> { src, mm: [w, h] covered by the image, wrap: 'mirror' | 'repeat', anchor: [x, Y] mm position of the image's left/bottom edge, avg: mean linear RGB, credit }
// 8 px/mm. The burl is the bass leaf with the bookmatch seam at x = 0; the board runs nut (top) to body end; the neck stripe is centred on x = 0.
export const PHOTOS = {
  'poplar-burl': { src: 'tex/poplar-burl.jpg', mm: [158, 362.125], wrap: 'mirror', anchor: [0, -125], avg: [0.493, 0.313, 0.137], credit: 'site owner' },
  'palemoon-ebony': { src: 'tex/palemoon-ebony.jpg', mm: [74, 506], wrap: 'mirror', anchor: [-37, 154.5], avg: [0.171, 0.11, 0.051], credit: 'site owner' },
  'maple-pinstriped-walnut-stripe': { src: 'tex/maple-stripe.jpg', mm: [72, 430.5], wrap: 'mirror', anchor: [-36, 271.5], avg: [0.674, 0.491, 0.322], credit: 'site owner' },
};
