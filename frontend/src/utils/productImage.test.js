import { expect, it } from 'vitest'
import { productImage } from './productImage.js'

it('shows the photo for an old placeholder', () => {
  expect(productImage('/images/lamp.svg')).toBe('/images/lamp.webp')
})

it('leaves every other picture alone', () => {
  expect(productImage('/images/lamp.webp')).toBe('/images/lamp.webp')
  expect(productImage('https://example.com/a.svg')).toBe('https://example.com/a.svg')
})
