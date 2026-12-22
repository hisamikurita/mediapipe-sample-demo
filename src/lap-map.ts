import { finish, type Race } from './race.ts'
import { deck, forks } from './track.ts'
import { paints } from './vehicles.ts'
import { chapter } from './story.ts'

// A one-lap diagram: the two festival gates share a chequered flag. Only
// distance determines progress. Lane choice changes the branch, never rank.
export function mapPoint(s: number, x: number) {
  const q = Math.min(finish, Math.max(0, s))
  const angle = 2 * Math.PI * q / finish
  const sin = Math.sin(angle), cos = Math.cos(angle)
  const fork = (deck(q, x).offset - x) * .27
  return {
    x: 170 + (125 + fork) * sin + 11 * Math.sin(3 * angle) - 9 * Math.sin(2 * angle),
    y: 97 + (66 + fork) * cos - 7 * Math.sin(3 * angle) + 6 * (1 - Math.cos(4 * angle)),
  }
}

type Pin = { x: number; y: number; left: number; top: number; id: number }

// Only spread the labels, never the anchor points. Keep a short leader line
// from each number to its actual station in a close pack or on the grid.
export function separateLabels(pins: Pin[]) {
  for (let pass = 0; pass < 10; pass++) {
    for (const a of pins) {
      if (a.id === 0) continue
      for (const b of pins) {
        if (b.id >= a.id) continue
        const dx = a.left - b.left, dy = a.top - b.top
        const min = b.id ? 20 : 23
        const d2 = dx*dx + dy*dy
        if (d2 >= min*min) continue
        const d = Math.sqrt(d2)
        const ux = d < .01 ? Math.cos(a.id*2.4) : dx / d
        const uy = d < .01 ? Math.sin(a.id*2.4) : dy / d
        const push = (min - d) * (b.id ? .5 : 1)
        a.left += ux*push
        a.top += uy*push
        if (b.id) {
          b.left -= ux*push
          b.top -= uy*push
        }
      }
      // Keep the crown and portrait readable when a pack reaches the
      // upper or lower edge of the central badge.
      if (Math.abs(a.left - 170) < 70 && Math.abs(a.top - 98) < 32) {
        if (Math.abs(a.x - 170) > 77) a.left = a.x < 170 ? 100 : 240
        else a.top = a.y < 98 ? 66 : 130
      }
      a.top = Math.max(11, Math.min(199, a.top))
      a.left = Math.max(11, Math.min(329, a.left))
    }
  }
}

function svg<K extends keyof SVGElementTagNameMap>(parent: Element, tag: K, attrs: Record<string, string | number> = {}) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, String(value))
  parent.append(el)
  return el
}

function buildRoute(root: Element) {
  const parts = []
  let end = 0
  for (const fork of forks) {
    parts.push({ start: end, end: fork.start, side: 0 })
    for (const side of [-1, 1]) parts.push({ start: fork.start, end: fork.end, side })
    end = fork.end
  }
  parts.push({ start: end, end: finish, side: 0 })
  const outlines = svg(root, 'g', { stroke: '#102453', 'stroke-width': 12 })
  const surface = svg(root, 'g', { stroke: '#f8fbff', 'stroke-width': 6 })
  const completed = svg(root, 'g', { stroke: '#ff665c', 'stroke-width': 6 })
  return parts.map(({ start, end, side }) => {
    const count = Math.ceil((end - start) / 8)
    let d = ''
    for (let i = 0; i <= count; i++) {
      const p = mapPoint(start + (end-start) * i/count, side)
      d += (i ? 'L' : 'M') + p.x.toFixed(2) + ' ' + p.y.toFixed(2)
    }
    svg(outlines, 'path', { d })
    svg(surface, 'path', { d })
    const path = svg(completed, 'path', { d, pathLength: 1, 'stroke-dasharray': '1 1' })
    return { path, start, end, side, fraction: -1 }
  })
}

function makePin(id: number) {
  const link = svg(document.querySelector('#map-links')!, 'line')
  const marker = svg(document.querySelector('#map-drivers')!, 'g', { 'data-car': id })
  svg(marker, 'circle', { r: id ? 9 : 12, fill: id ? paints[id] : '#f43e54', stroke: 'white', 'stroke-width': 2 })
  if (id) svg(marker, 'text', { y: 4.5, stroke: '#0e173ecc', 'stroke-width': 2, 'paint-order': 'stroke' }).textContent = String(id)
  else svg(marker, 'path', { fill: 'white', d: 'M0 7Q-13-2-6-6Q-3-8 0-4Q3-8 6-6Q13-2 0 7' })
  return { marker, link, id, x: 0, y: 0, left: 0, top: 0 }
}

export class LapMap {
  private parts = buildRoute(document.querySelector('#course-lines')!)
  private pins = paints.map((_, id) => makePin(id))
  private chosen = new Map<number, number>()
  private current?: Race
  private first = -1
  private previous = -1
  private root: HTMLElement

  constructor(root: HTMLElement) {
    this.root = root
  }

  draw(race: Race) {
    const s = race.distance
    if (this.current !== race) {
      this.current = race
      this.first = this.previous = -1
      this.chosen.clear()
    }
    if (s === 0 && this.previous === 0 && race.elapsed === 0) return
    const leader = race.leader
    if (leader !== this.first) {
      this.first = leader
      document.getElementById('leader')!.textContent = leader ? 'CPU ' + leader : 'YOU'
      const image = document.getElementById('leader-car') as HTMLImageElement
      image.src = import.meta.env.BASE_URL + 'driver-' + leader + '.webp'
      for (const pin of this.pins) pin.marker.classList.toggle('leading', pin.id === leader)
    }
    const station = Math.floor(s)
    this.root.setAttribute('aria-valuenow', String(station))
    this.root.setAttribute('aria-valuetext', chapter(s) + ' ' + station + ' m、1位は' + (leader ? 'CPU ' + leader : 'あなた'))
    for (const part of this.parts) {
      if (part.side && s >= part.start && s <= part.end) this.chosen.set(part.start, Math.sign(race.x))
      const used = !part.side || part.side === this.chosen.get(part.start)
      const f = used ? Math.max(0, Math.min(1, (s - part.start) / (part.end - part.start))) : 0
      if (part.fraction === f) continue
      part.fraction = f
      part.path.style.display = f === 0 ? 'none' : ''
      part.path.setAttribute('stroke-dashoffset', String(1 - f))
    }
    const active = this.pins.slice(0, race.cars.length + 1)
    if (active.length !== this.pins.length) {
      for (const pin of this.pins.slice(active.length)) {
        pin.marker.style.display = pin.link.style.display = 'none'
      }
    }
    for (const pin of active) {
      pin.marker.style.display = ''
      const car = pin.id ? race.cars[pin.id-1] : race
      const p = mapPoint(car.distance, car.x)
      const fresh = this.previous < 0 || Math.abs(this.previous - s) > 100
      const dx = fresh ? 2 * Math.cos(pin.id * 2.4) : .82 * (pin.left - pin.x)
      const dy = fresh ? 2 * Math.sin(pin.id * 2.4) : .82 * (pin.top - pin.y)
      pin.x = p.x
      pin.y = p.y
      pin.left = p.x + (pin.id ? dx : 0)
      pin.top = p.y + (pin.id ? dy : 0)
      pin.marker.style.opacity = car.fall > 0 ? '.54' : '1'
    }
    separateLabels(active)
    for (const pin of active) {
      pin.marker.setAttribute('transform', 'translate(' + pin.left.toFixed(1) + ' ' + pin.top.toFixed(1) + ')')
      const apart = Math.abs(pin.x - pin.left) + Math.abs(pin.y - pin.top) > 10
      pin.link.style.display = apart ? '' : 'none'
      if (apart) {
        pin.link.setAttribute('x1', String(pin.x))
        pin.link.setAttribute('y1', String(pin.y))
        pin.link.setAttribute('x2', String(pin.left))
        pin.link.setAttribute('y2', String(pin.top))
      }
    }
    this.previous = s
  }
}
