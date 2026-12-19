export function getGroupPrice(peopleJoined, priceLevels) {
  for (const level of priceLevels) {
    if (peopleJoined >= level.people) {
      return level.price;
    }
  }

  return null;
}