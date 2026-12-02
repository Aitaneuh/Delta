import { describe, it, expect } from 'vitest'
import names from '../data/openingNames.json'
import { OPENING_GUIDES, findGuide } from '../data/openingGuides'

const allNames = Object.values(names as Record<string, string[]>).map(([, name]) => name!)

describe('opening guides', () => {
  it.each(OPENING_GUIDES.flatMap((guide) => guide.names))(
    '"%s" is the name of at least one position in the dataset',
    (name) => {
      expect(allNames.some((opening) => findGuide(opening)?.names.includes(name))).toBe(true)
    },
  )

  it('picks the most specific guide', () => {
    expect(findGuide('Sicilian Defense: Najdorf Variation, English Attack')?.names).toEqual([
      'Sicilian Defense: Najdorf Variation',
    ])
    expect(findGuide('Sicilian Defense: Kan Variation')?.names).toEqual(['Sicilian Defense'])
    expect(findGuide("King's Gambit Accepted: Kieseritzky Gambit")?.names).toEqual([
      "King's Gambit",
    ])
  })

  it('does not match a name that only shares the first letters', () => {
    expect(findGuide("Queen's Gambit Declined")?.names).toEqual(["Queen's Gambit Declined"])
    expect(findGuide('Italian Gamebook')).toBeNull()
    expect(findGuide(null)).toBeNull()
  })
})
