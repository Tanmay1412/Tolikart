// The first version of the store had grey placeholder drawings. Closed deals are
// never changed, so they still name one (/images/lamp.svg). Show its photo instead.
export function productImage(image) {
  return image.replace(/^\/images\/(.+)\.svg$/, '/images/$1.webp')
}
