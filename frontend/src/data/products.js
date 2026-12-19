// Sample products until the backend exists.
// All prices are whole paise: 80000 = ₹800.
// lowestGroupPrice stands in for a price the backend will send us later.
// priceLevels goes from the largest group to the smallest. The cheapest level
// must equal lowestGroupPrice.

const HOUR = 60 * 60 * 1000 // one hour in milliseconds

export const categories = ['All', 'Electronics', 'Fashion', 'Home', 'Beauty']

export const products = [
  {
    id: 1,
    name: 'Wireless Earbuds',
    category: 'Electronics',
    image: '/images/earbuds.svg',
    normalPrice: 249900,
    lowestGroupPrice: 149900,
    priceLevels: [
      { people: 50, price: 149900 },
      { people: 10, price: 179900 },
    ],
    peopleJoined: 34,
    endsAt: Date.now() + 6 * HOUR,
  },
  {
    id: 2,
    name: 'Smart Watch',
    category: 'Electronics',
    image: '/images/smartwatch.svg',
    normalPrice: 399900,
    lowestGroupPrice: 279900,
    priceLevels: [
      { people: 50, price: 279900 },
      { people: 10, price: 319900 },
    ],
    peopleJoined: 58,
    endsAt: Date.now() + 12 * HOUR,
  },
  {
    id: 3,
    name: 'Running Sneakers',
    category: 'Fashion',
    image: '/images/sneakers.svg',
    normalPrice: 199900,
    lowestGroupPrice: 119900,
    priceLevels: [
      { people: 50, price: 119900 },
      { people: 10, price: 149900 },
    ],
    peopleJoined: 21,
    endsAt: Date.now() + 3 * HOUR,
  },
  {
    id: 4,
    name: 'Travel Backpack',
    category: 'Fashion',
    image: '/images/backpack.svg',
    normalPrice: 149900,
    lowestGroupPrice: 89900,
    priceLevels: [
      { people: 50, price: 89900 },
      { people: 10, price: 109900 },
    ],
    peopleJoined: 9,
    endsAt: Date.now() + 24 * HOUR,
  },
  {
    id: 5,
    name: 'Cookware Set',
    category: 'Home',
    image: '/images/cookware.svg',
    normalPrice: 349900,
    lowestGroupPrice: 229900,
    priceLevels: [
      { people: 50, price: 229900 },
      { people: 10, price: 269900 },
    ],
    peopleJoined: 47,
    endsAt: Date.now() + 18 * HOUR,
  },
  {
    id: 6,
    name: 'Desk Lamp',
    category: 'Home',
    image: '/images/lamp.svg',
    normalPrice: 99900,
    lowestGroupPrice: 60000,
    priceLevels: [
      { people: 50, price: 60000 },
      { people: 10, price: 80000 },
    ],
    peopleJoined: 112,
    endsAt: Date.now() + 2 * HOUR,
  },
  {
    id: 7,
    name: 'Face Serum',
    category: 'Beauty',
    image: '/images/face-serum.svg',
    normalPrice: 79950,
    lowestGroupPrice: 49950,
    priceLevels: [
      { people: 50, price: 49950 },
      { people: 10, price: 59950 },
    ],
    peopleJoined: 15,
    endsAt: Date.now() + 8 * HOUR,
  },
  {
    id: 8,
    name: 'Hair Dryer',
    category: 'Beauty',
    image: '/images/hair-dryer.svg',
    normalPrice: 179900,
    lowestGroupPrice: 109900,
    priceLevels: [
      { people: 50, price: 109900 },
      { people: 10, price: 134900 },
    ],
    peopleJoined: 63,
    endsAt: Date.now() + 30 * HOUR,
  },
]
