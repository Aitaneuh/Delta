import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import RatingChart from '../components/stats/RatingChart.vue'

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    disconnect() {}
  },
)

describe('RatingChart', () => {
  it('draws a separate line for each site, so two ratings never alternate on one line', () => {
    const wrapper = mount(RatingChart, {
      props: {
        history: [
          { game_type: 'blitz', source: 'chess.com', month: '2026-01', rating: 1400 },
          { game_type: 'blitz', source: 'lichess', month: '2026-01', rating: 1750 },
          { game_type: 'blitz', source: 'chess.com', month: '2026-02', rating: 1420 },
          { game_type: 'blitz', source: 'lichess', month: '2026-02', rating: 1760 },
        ],
      },
    })

    const legend = wrapper.findAll('li').map((item) => item.text())
    expect(legend).toEqual(['Blitz · Lichess 1760', 'Blitz · Chess.com 1420'])
    const paths = wrapper.findAll('path')
    expect(paths).toHaveLength(2)
    expect(paths[1]!.attributes('stroke-dasharray')).toBe('6 4')
  })

  it('keeps plain labels for a player on one site', () => {
    const wrapper = mount(RatingChart, {
      props: {
        history: [
          { game_type: 'rapid', source: 'lichess', month: '2026-01', rating: 1600 },
          { game_type: 'rapid', source: 'lichess', month: '2026-02', rating: 1650 },
        ],
      },
    })
    expect(wrapper.findAll('li').map((item) => item.text())).toEqual(['Rapid 1650'])
    expect(wrapper.find('path').attributes('stroke-dasharray')).toBeUndefined()
  })
})
