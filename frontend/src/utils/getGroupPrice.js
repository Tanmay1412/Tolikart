export function getGroupPrice(peopleJoined, priceLevels) {
  let best = null;

  for (const level of priceLevels) {
    if (peopleJoined >= level.people) {
      if (best === null || level.price < best) {
        best = level.price;
      }
    }
  }

  return best;
}