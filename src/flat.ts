import { rearImage, rivalGrid, vehicleIds, twoWheels } from './vehicles'
import { Race, rescuePose, bend, boosts, center, finish, lane, roadEdge, slope } from './race'
import { deck, forkAt, inOrbit, orbit, orbitLight, onWater, openEdge, roadEdgeAt, startLine, rideMode, voyage } from './track'
import { VictoryRun } from './victory'
import { features, featureX, rebound, shardCount, shardPose, shatterDuration, type Feature } from './stage'
import { festivalCue, heartFlight } from './story'
import { PassGlance } from './motion'

const texture = Array.from({ length: 40 }, (_, i) => (i * 0.618033989) % 1)
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

export class FlatRenderer {
  private ctx: CanvasRenderingContext2D
  private glance = new PassGlance()
  static async load(canvas: HTMLCanvasElement) {
    const rivals = rivalGrid.map((_, i) => 'car-' + (i + 1))
    const [sky, ...cars] = await Promise.all(
      ['sky', ...rivals, ...vehicleIds.map(rearImage), ...vehicleIds.map(id => 'foil-' + id),
        ...rivalGrid.map((_, i) => 'board-' + (i + 1)),
        ...vehicleIds.map(id => 'motion-' + id), 'backdrop-orbit', 'backdrop-pearl', 'backdrop-sea', 'backdrop-azure'].map(async (name) => {
        const image = new Image()
        image.src = import.meta.env.BASE_URL + name + '.webp'
        await image.decode()
        return image
      }),
    )
    const backdrops = cars.splice(-4)
    const poses = cars.splice(-vehicleIds.length)
    return new FlatRenderer(canvas, sky, cars, backdrops, poses)
  }
  private horizon = 0
  private scale = 0
  private eye = 0
  private focal = 0

  private constructor(
    canvas: HTMLCanvasElement,
    private sky: HTMLImageElement,
    private sprites: HTMLImageElement[],
    private backdrops: HTMLImageElement[],
    private poses: HTMLImageElement[],
  ) {
    this.ctx = canvas.getContext('2d', { alpha: false })!
    this.resize()
  }

  resize() {
    const canvas = this.ctx.canvas
    const aspect = innerWidth / innerHeight
    const height = (canvas.height = Math.max(540, Math.round(440 / aspect)))
    const width = (canvas.width = Math.round(height * aspect))
    this.horizon = Math.round(height * 0.31)
    this.scale = Math.min(height * 0.14, width * 0.104)
    this.eye = (height * 0.686 - this.horizon) / this.scale
    this.focal = Math.min(height * 1.25, width * 0.95)
  }

  draw(race: Race, _turn?: number, _countdown?: number) {
    const c = this.ctx
    const { width, height } = c.canvas
    const { horizon, focal, eye, scale } = this
    const { distance, steer, x, elapsed } = race
    const pose = rescuePose(race.fall, x, distance)
    const ride = rideMode(distance)
    const phase = reducedMotion.matches ? 0 : elapsed
    const tangent = slope(distance)
    const origin = center(distance)
    const shake = reducedMotion.matches ? 0 : Math.round(race.hit * 5 * Math.sin(elapsed * 85))
    const pan = race instanceof VictoryRun && width > height * 1.15 ? .19 * Math.min(1, race.seconds / 1.5) : 0
    const mid = Math.round(width * (0.5 + pan)) + shake
    const cameraOffset = deck(distance, x).offset - x + pose.x * 0.67
    const cameraBack = focal / scale

    const screenX = (z: number, k: number) =>
      Math.round(mid + k * (center(distance + z) - origin - tangent * z - cameraOffset))

    const { dusk, power } = festivalCue(distance)
    const skyHeight = Math.max(height * 0.44, width * 0.38)
    const skyWidth = (skyHeight * this.sky.width) / this.sky.height
    c.fillStyle = '#76d2de'
    c.fillRect(0, 0, width, height)
    c.drawImage(
      this.sky,
      (width - skyWidth) * (.5 + .5 * Math.tanh(tangent * 1.28)),
      horizon - skyHeight * 0.62,
      skyWidth,
      skyHeight,
    )
    if (dusk > 0) {
      c.globalAlpha = dusk * .61
      const sunset = c.createLinearGradient(0, 0, 0, horizon)
      sunset.addColorStop(0, '#6c3599')
      sunset.addColorStop(.86, '#ff8771')
      sunset.addColorStop(1, '#ffca79')
      c.fillStyle = sunset
      c.fillRect(0, 0, width, horizon)
      c.globalAlpha = 1
    }
    if (distance < orbit.start || distance > voyage.exit) {
      const grass = c.createLinearGradient(0, horizon, 0, height)
      grass.addColorStop(0, dusk > .5 ? '#726689' : '#83c5a2')
      grass.addColorStop(1, dusk > .5 ? '#203451' : '#2d8b79')
      c.fillStyle = grass
      c.fillRect(0, horizon, width, height - horizon)
    }
    const marks = [orbit.start, voyage.entry, voyage.sea, voyage.shore, voyage.exit]
    for (const [i, plate] of this.backdrops.entries()) {
      const alpha = i === 0 ? orbitLight(distance) : Math.min(1, (distance - marks[i] + 46) / 46, (marks[i + 1] + 46 - distance) / 46)
      if (alpha <= 0) continue
      c.globalAlpha = alpha
      const w = Math.max(width * 1.09, height * plate.width / plate.height)
      c.drawImage(plate, (width - w) / 2 - x * width * .006, 0, w, w * plate.height / plate.width)
    }
    c.globalAlpha = 1
    // Project each hoop from its actual station, including at the entrances.
    for (const [start, end] of [[voyage.entry, voyage.sea], [voyage.shore, voyage.exit]]) {
      if (distance < start - 170 || distance > end) continue
      const peach = start === voyage.entry
      const clock = reducedMotion.matches ? 0 : elapsed
      for (let s = Math.min(end, Math.floor((distance + 170) / 12) * 12); s >= Math.max(start, distance); s -= 12) {
        const z = s - distance
        const k = focal / (z + cameraBack)
        c.beginPath()
        c.arc(screenX(z, k), horizon, k * 12, 0, Math.PI * 2)
        c.globalAlpha = .53
        c.strokeStyle = s % 36 ? (peach ? '#fff8ee' : '#24edff') : (peach ? '#204acf' : '#ff4562')
        c.lineWidth = .24 * k
        c.stroke()
        const a = s * .042 + (peach ? 1.04 : -.78) * clock
        c.beginPath()
        c.arc(screenX(z, k), horizon, k * 12, a, a + .82)
        c.strokeStyle = '#ffffff'
        c.lineWidth = .36 * k
        c.stroke()
        c.globalAlpha = 1
      }
      for (let i = 0; i < 30; i++) {
        const q = (i * 12 + (end - start) - clock * (peach ? 17 : 23) % (end - start)) % (end - start)
        const z = start + q - distance
        if (z < 0 || z > 140) continue
        const k = focal / (z + cameraBack)
        const angle = i * 2.4 + clock * (peach ? .63 : -.79)
        c.save()
        c.translate(screenX(z, k) + Math.cos(angle) * k * 9, horizon + Math.sin(angle) * k * 9)
        c.rotate(angle + clock)
        c.globalAlpha = Math.min(.8, q / 15, (end - start - q) / 15)
        c.lineWidth = k * .29
        c.strokeStyle = peach ? (i % 2 ? '#fa603f' : '#135fea') : '#aeffff'
        c.beginPath()
        if (i % 3 === 0) c.arc(0, 0, k, 0, Math.PI * 2)
        else c.roundRect(-k, -k, 2*k, 2*k, .19*k)
        c.stroke()
        c.restore()
      }
    }
    const pad = boosts.find((p) => p.distance - distance > -14)
    // Inverse perspective: each screen scanline maps to one position on the track.
    for (let y = horizon + 1; y < height; y++) {
      const k = (y - horizon) / eye
      const z = focal / k - cameraBack
      if (z > 300) continue
      const world = z + distance
      const originX = screenX(z, k)
      const split = forkAt(world)
      const innerLeft = split ? deck(world, -1).offset + 1 : 0
      const innerRight = split ? deck(world, 1).offset - 1 : 0
      const cx = originX + Math.round((innerLeft + innerRight) * .5 * k)
      const gap = Math.round((innerRight - innerLeft) * .5 * k)
      const edgeAt = roadEdgeAt(world)
      const half = Math.round(edgeAt * k) + gap
      const left = cx - half
      const band = Math.floor(world / 3) & 1
      const sea = onWater(world)
      const space = inOrbit(world)
      const gapEdge = openEdge(world)
      if (sea) {
        const swell = Math.sin(world * .124 - 1.77 * phase) + .44 * Math.sin(world * .199 + 1.22 * phase)
        const chop = Math.cos(world * .83 + phase * 2.1 + swell)
        c.fillStyle = `hsl(${194 + 6 * swell} 84% ${49 + 8 * swell + 3 * chop}%)`
      } else if (space) c.fillStyle = world % 6 < .065 ? '#477eac' : '#192944'
      else c.fillStyle = gapEdge ? (world < voyage.sea ? '#eddbfb' : '#2046b7') : '#677078'
      if (space && split) {
        c.fillRect(left, y, half - gap, 1)
        c.fillRect(cx + gap, y, half - gap, 1)
      } else c.fillRect(left, y, half * 2, 1)
      if (split && !space) {
        c.fillStyle = '#2ea4b9'
        c.fillRect(cx - gap, y, gap * 2, 1)
      }
      const line = Math.max(1, Math.round(0.14 * k))
      for (const side of [-1, 1]) {
        const edge = cx + side * half
        const at = (d: number) => cx + side * (gap + Math.round(d * k))
        if (sea) {
          c.fillStyle = '#edffff66'
          for (let i = 0; i < 3; i++) {
            const v = world * .43 + side + i * 1.65 + phase * 1.7
            const shimmer = Math.max(0, Math.sin(v + Math.cos(v * 2.6)) - .54)
            c.fillRect(at(1 + 1.7 * i + .56 * Math.cos(v)), y, side * Math.round(k * .56 * shimmer), 1)
          }
        } else {
          c.fillStyle = space ? '#162439' : gapEdge ? '#91b0ff' : '#5d656e'
          c.fillRect(at(3.1), y, side * Math.round(k * 0.18), 1)
          c.fillRect(at(4.42), y, side * Math.round(k * 0.21), 1)
        }
        c.fillStyle = '#f4ccff'
        if (split) {
          c.fillRect(at(0), y, side * line * 2, 1)
          c.fillStyle = side < 0 ? '#ff5273' : '#23c9cb'
          c.fillRect(at(0.25), y, side * line * 2, 1)
          c.fillStyle = '#f4ccff'
        } else if (Math.floor(world / 5) % 3 === 0) c.fillRect(at(lane / 2), y, side * line, 1)
        c.fillRect(at(edgeAt - .38), y, side * line, 1)
        c.fillStyle = space ? '#30b5ee' : band ? '#ff4275' : '#ffc2e8'
        c.fillRect(at(edgeAt - .25), y, side * Math.ceil(0.28 * k), 1)
        if (gapEdge) {
          c.fillStyle = band ? '#ff6042' : '#ffb72f'
          c.fillRect(at(edgeAt - .32), y, side * Math.ceil(.32 * k), 1)
          continue
        }
        if (sea) {
          c.fillStyle = '#fff9d7'
          c.fillRect(edge, y, side * Math.ceil(.38 * k), 1)
          c.fillStyle = '#bffaff'
          const foam = (.38 + .34 * Math.sin(world / 7 + side + phase * 1.7)) * k
          c.fillRect(edge + side * Math.round(k * 1.4 + foam), y, side * Math.ceil(foam), 1)
          continue
        }
        // Outside of the elevated highway and its illuminated crash barrier.
        const railTop = y - Math.floor(0.91 * k)
        if (space) {
          c.fillStyle = '#213d63'
          c.fillRect(edge, railTop, side * Math.ceil(.38 * k), y - railTop)
          c.fillStyle = world % 14 < 1.3 ? '#ff775a' : '#7ffaff'
          c.fillRect(edge, railTop, side * Math.ceil(.38 * k), Math.max(1, Math.ceil(.09 * k)))
          continue
        }
        c.fillStyle = '#fff3c8'
        c.fillRect(edge, railTop, side * Math.ceil(0.6 * k), y - railTop)
        c.fillStyle = '#ff4e95'
        c.fillRect(edge, railTop, side * Math.ceil(0.62 * k), Math.max(1, Math.ceil(0.07 * k)))
        c.fillStyle = '#ffc249'
        c.fillRect(edge, railTop + Math.ceil(0.33 * k), side * Math.ceil(0.6 * k), Math.ceil(0.1 * k))
        if (world % 6 < 0.22) {
          c.fillStyle = '#fff898'
          c.fillRect(edge, railTop, side * Math.ceil(0.33 * k), Math.ceil(0.22 * k))
        }
        c.fillStyle = '#ffa399'
        c.fillRect(edge, y, side * Math.ceil(0.56 * k), 1)
      }
      if (pad) {
        const dz = pad.distance - z - distance
        if (dz < 3 && dz > -9) {
          for (const padX of pad.paired ? [pad.x, -pad.x] : [pad.x]) {
            const px = originX + Math.round(deck(world, padX).offset * k)
            const r = Math.round(k * 1.45)
            c.fillStyle = '#065b9a'
            c.fillRect(px - r, y, 2 * r, 1)
            const delta = (dz + 9) % 4
            const a = Math.round((delta * 0.49 - 0.56) * k)
            c.fillStyle = '#47fffc'
            for (const sign of [-1, 1]) {
              c.fillRect(px + sign * r, y, sign * line, 1)
              c.fillRect(
                px + sign * Math.max(a, 0),
                y,
                sign * (Math.min(Math.round(delta * 0.49 * k), r) - Math.max(a, 0)),
                1,
              )
            }
          }
        }
      }
      if ((world >= finish && world < finish + 2.4) || (world >= startLine && world < startLine + 1.425)) {
        for (let i = -10; i < 10; i++) {
          c.fillStyle = (i + Math.floor(world / 0.6)) % 2 === 0 ? '#fef1fc' : '#100736'
          c.fillRect(cx + Math.round((i * half) / 10), y, Math.ceil(half / 10), 1)
        }
      }
    }

    const objects = race.cars
      .map((car) => ({ z: car.distance - distance, car }))
      .filter(({ z }) => z > -cameraBack * 0.48 && z < 300)
    const contact = race.obstacleHit
    const age = contact ? elapsed - contact.time : 0
    const scenery: { z: number; gate?: number; feature?: Feature; flight?: ReturnType<typeof rebound> }[] = []
    for (const feature of features) {
      if (contact?.feature === feature) {
        if (feature.kind === 'ball' && !reducedMotion.matches && age < .82) {
          const flight = rebound(contact, age)
          scenery.push({ z: flight.s - distance, feature, flight })
        }
        continue
      }
      const z = feature.s - distance
      if (z > -1 && z < 135) scenery.push({ z, feature })
    }
    for (let i = Math.max(1, Math.ceil((distance - cameraBack * 0.7) / 26)); i * 26 < distance + 235; i++)
      scenery.push({ z: i * 26 - distance })
    for (const mark of [startLine, 1000, 2000, finish]) {
      const z = mark - distance
      if (z < 230 && z >= -cameraBack * 0.7)
        scenery.push({ z, gate: mark })
    }
    const items = [...objects, ...scenery].sort((a, b) => b.z - a.z)
    for (const item of items) {
      const k = focal / (cameraBack + item.z)
      const cx = screenX(item.z, k)
      const y = Math.round(horizon + eye * k)
      if ('car' in item) {
        const { x, paint, distance, turbo, vehicle } = item.car
        const px = cx + Math.round(deck(distance, x).offset * k)
        const rival = rescuePose(item.car.fall, x, distance)
        this.car(px + (rival.x - x) * k, y - rival.height * k, k, paint - 1, rideMode(distance), vehicleIds.indexOf(vehicle))
        if (turbo) this.jets(px, y, k, twoWheels(vehicle), elapsed)
      } else if (item.feature) {
        const f = item.feature
        const x = item.flight?.x ?? featureX(f, elapsed)
        c.save()
        c.translate(cx + x * k, y - (item.flight?.rise ?? 0) * k)
        c.scale(k, k)
        c.globalAlpha = item.flight ? Math.min(1, (.82 - age) / .32) : Math.min(1, (item.z + 1) / 2)
        if (f.kind === 'ring') {
          c.lineWidth = .55
          c.beginPath()
          c.arc(0, -1.33, f.radius + .16, Math.PI * .83, Math.PI * 2.17)
          c.strokeStyle = '#00e6fa'
          c.stroke()
          c.setLineDash([.61, .97])
          c.lineDashOffset = -phase * 1.4
          c.strokeStyle = '#fff'
          c.stroke()
        } else if (f.kind === 'ice') {
          c.fillStyle = '#347bec'
          c.strokeStyle = '#ceffff'
          c.lineWidth = .08
          c.beginPath()
          c.roundRect(-f.radius, -2.15 * f.radius, 2*f.radius, 2*f.radius, .11)
          c.fill()
          c.stroke()
          c.fillStyle = '#90f2ff'
          c.fillRect(-f.radius, -2.15*f.radius, .32, 2*f.radius)
        } else {
          c.translate(0, -.78 * f.radius)
          c.rotate(-x / f.radius)
          for (let i = 0; i < 8; i++) {
            c.fillStyle = ['#fff', '#ff6252', '#fff', '#096fca'][i % 4]
            c.beginPath()
            c.moveTo(0,0)
            c.arc(0,0,f.radius,i*Math.PI/4,(i+1)*Math.PI/4)
            c.fill()
          }
        }
        c.restore()
      } else if (item.gate) {
        this.gate(cx, y, k, item.gate, phase, power)
      } else if (distance + item.z < orbit.start || distance + item.z > voyage.exit) {
        if (!forkAt(distance + item.z) && k > 4) {
          for (let i = -7; i <= 7; i++) {
            const px = cx + k * .78 * i
            const py = y - k * (4.67 + i*i*.013)
            c.fillStyle = ['#ff7669', '#fff7d9', '#10bdae', '#ffce39'][(i + 7) % 4]
            c.beginPath()
            c.moveTo(px - .34*k, py)
            c.lineTo(px + .34*k, py)
            c.lineTo(px + .14*k*Math.sin(phase*4 + i), py + .64*k)
            c.fill()
          }
        }
        for (const side of [-1, 1]) {
          const x = cx + Math.round(deck(distance + item.z, side * 6.03).offset * k)
          if (x < -k * 2 || x > width + k * 2) continue
          const pole = Math.ceil(k * 0.105)
          const top = y - Math.round(k * 5.3)
          const lamp = Math.round(k * 1.42)
          c.fillStyle = '#171042'
          c.fillRect(x, top, side * pole, Math.round(4.48 * k))
          c.fillRect(x, top, -side * lamp, pole)
          c.fillStyle = '#d257b4'
          c.fillRect(x, top + pole, side * Math.ceil(pole * 0.32), Math.round(4.31 * k))
          c.fillStyle = '#ff6695'
          c.fillRect(x - side * lamp, top + pole, side * Math.round(k * 0.81), pole * 2)
          c.fillStyle = '#fffcb3'
          if (k > 6) {
            c.shadowColor = '#ff9638'
            c.shadowBlur = k * 0.4
          }
          c.fillRect(x - side * lamp, top + pole, side * Math.round(k * 0.81), pole)
          c.shadowBlur = 0
          c.fillStyle = '#ffe751'
          c.fillRect(x, y - Math.ceil(k * 1.25), side * pole * 2, Math.ceil(k * 0.41))
          const curve = bend(distance + item.z + 35)
          if (curve * side < -0.002 && k > 3) {
            const signWidth = Math.round(k * 1.65)
            const signHeight = Math.round(k * 0.92)
            const base = y - Math.round(k * 1.62)
            c.fillStyle = '#130931'
            c.fillRect(x, base, side * signWidth, -signHeight)
            c.fillStyle = '#ffe32b'
            for (let j = 1; j < signHeight - 1; j++) {
              const dx = Math.round(Math.abs(j - signHeight / 2) * 0.65)
              for (let i = 0; i < 2; i++)
                c.fillRect(
                  x + side * (dx + 2 + i * Math.floor(signWidth * 0.46)),
                  base - j,
                  side * Math.ceil(signWidth * 0.22),
                  1,
                )
            }
          }
        }
      }
    }

    const carX = Math.round(mid + pose.x * 0.33 * scale)
    const bob = ride && !reducedMotion.matches ? .09 * Math.sin(distance * .124 - phase * 1.77) : 0
    const carY = Math.round(horizon + (eye - bob) * scale)
    if (race.turbo && !reducedMotion.matches) {
      c.fillStyle = '#73fffeab'
      for (let i = 0; i < 20; i++) {
        const t = (elapsed * 3 + texture[i]) % 1
        const x = mid + (i % 2 ? 1 : -1) * width * (0.27 + 0.39 * t)
        const y = horizon + (texture[i + 20] - 0.3) * height * t
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x + (x - mid) * 0.17, y + (y - horizon) * 0.17)
        c.lineTo(x, y + 2)
        c.fill()
      }
    }
    c.save()
    c.translate(carX, carY - pose.height * scale)
    c.rotate(-pose.roll)
    c.transform(1, steer * 0.028, -steer * 0.14, 1, 0, 0)
    const bike = twoWheels(race.vehicle)
    if (bike) c.rotate(steer * 0.16)
    const id = vehicleIds.indexOf(race.vehicle)
    const look = reducedMotion.matches ? 0 : this.glance.sample(race)
    const turnFrame = Math.abs(look) < .23 ? -1 : look < -.74 ? 0 : look < 0 ? 1 : look < .74 ? 2 : 3
    const waveFrame = turnFrame >= 0 ? 4 + turnFrame : reducedMotion.matches ? -1 :
      8 + Math.round(distance / (48 * Math.PI) * 16) % 16
    this.car(0, 0, scale, rivalGrid.length + id, ride, id, turnFrame, waveFrame)
    if (race.turbo) this.jets(0, 0, scale, bike, elapsed)
    c.restore()
    if (!(race instanceof VictoryRun)) {
      const { gust, join, launch, fade } = heartFlight(distance)
      const held = join * (1 - launch)
      const size = height * (.032 - .011 * gust) * (1 - held) * fade
      if (size > .1) {
        c.save()
        c.translate(mid - width * (.068 + .046 * Math.sin(phase * 1.5)),
          horizon + height * (held * .19 - .074 + .025 * Math.sin(phase * 2)))
        c.scale(size, size)
        this.heart('#ff6252')
        c.restore()
      }
    }
    if (contact?.feature.kind === 'ice' && !reducedMotion.matches && age < shatterDuration) {
      for (let i = 0; i < shardCount; i++) {
        const chip = shardPose(contact, age, i)
        const z = chip.s - distance
        if (z < -.6 * cameraBack) continue
        const k = focal / (cameraBack + z)
        c.save()
        c.translate(screenX(z, k) + chip.x * k, horizon + (eye - chip.height) * k)
        c.rotate(chip.spin)
        c.scale(chip.size * k, chip.size * k)
        c.fillStyle = i % 2 ? '#91e6ff' : '#d9fcff'
        c.beginPath()
        c.moveTo(-.4, -.1)
        c.lineTo(.25, -.36)
        c.lineTo(.2, .5)
        c.fill()
        c.restore()
      }
    }
    if (race.hit > 0 && !contact && !reducedMotion.matches) {
      c.fillStyle = 'rgba(255,30,75,' + race.hit * 0.46 + ')'
      c.fillRect(0, 0, width, height)
    }
  }

  private jets(x: number, y: number, k: number, bike: boolean, elapsed: number) {
    const c = this.ctx
    const h = k * (0.32 + (reducedMotion.matches ? 0 : 0.2 * Math.sin(elapsed * 60)))
    for (const side of [-1, 1]) {
      const px = x + side * k * (bike ? 0.34 : 0.5)
      c.fillStyle = '#16d6ff'
      c.fillRect(px - k * 0.08, y - k * 0.15, k * 0.16, h)
      c.fillStyle = '#edffff'
      c.fillRect(px - k * 0.04, y - k * 0.15, k * 0.08, h * 0.72)
    }
  }

  private car(x: number, y: number, k: number, paint: number, ride: number, id: number, turn = -1, wave = -1) {
    const c = this.ctx
    const w = Math.round(2.92 * k),
      h = Math.round(w * 0.875)
    const left = Math.round(x - w / 2)
    const board = paint < rivalGrid.length ? vehicleIds.length + paint : id
    const frame = ride ? wave : turn
    const still = ride ? rivalGrid.length + vehicleIds.length + board : paint
    if (frame < 0) c.drawImage(this.sprites[still], left, y - h, w, h)
    else c.drawImage(this.poses[id], frame % 4 * 256, Math.floor(frame / 4) * 224, 256, 224, left, y - h, w, h)
  }

  private heart(color: string) {
    const c = this.ctx
    c.fillStyle = color
    c.beginPath()
    c.moveTo(0,1)
    c.bezierCurveTo(-2,-.38,-.64,-1.5,0,-.6)
    c.bezierCurveTo(.64,-1.5,2,-.38,0,1)
    c.fill()
  }

  private gate(cx: number, y: number, k: number, mark: number, time: number, power: number) {
    const c = this.ctx
    const stage = mark === startLine || mark === finish
    c.save()
    c.translate(cx, y)
    c.scale(k, k)
    c.fillStyle = '#12244d'
    const w = stage ? 1.16 : .38
    for (const side of [-1, 1]) c.fillRect(side * roadEdge, -6.8, side * w, 6.8)
    c.fillRect(-roadEdge - .3, -6.6, 2 * roadEdge + .6, 2)
    for (let i = -12; i <= 12; i++) {
      const volume = Math.floor(2.5 + 1.45 * Math.sin(time * 7 + i * .8) + power)
      for (let j = 0; j <= volume; j++) {
        c.fillStyle = ['#34dde2','#27d6b2','#ffdf54','#ff9257','#ff645d'][j]
        c.fillRect(i*.44 - .18, -5.07 - .31*j, .36, .24)
      }
    }
    c.translate(0, -5.96)
    c.beginPath()
    c.arc(0, 0, 1.38, 0, 2*Math.PI)
    c.fillStyle = '#12244d'
    c.fill()
    c.strokeStyle = '#fffbe6'
    c.lineWidth = .1
    c.stroke()
    this.heart(stage && power < .5 ? '#42517c' : '#ff6252')
    c.restore()
  }
}
