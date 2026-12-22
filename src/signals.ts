import { forkHint, type Race } from './race.ts'
import { stageHint, upcomingFeature } from './stage.ts'
import { heading, openEdge, roadEdgeAt, voyage } from './track.ts'

// Each arrow points to the suggested line. Chase rings, dodge solid props.
// Retain an equivalent spoken cue for players using a screen reader.
export function courseCue(race: Race) {
  const { distance: s, x, fall, obstacleHit } = race
  if (fall > 0) return { icon: 'rescue', side: 0, label: 'コースに復帰中' }
  if (openEdge(s) && Math.abs(x) > roadEdgeAt(s) - 1.35)
    return { icon: 'edge', side: -Math.sign(x), label: '中央へ' }
  if (obstacleHit && race.elapsed - obstacleHit.time < .68) return
  const { entry, sea, shore } = voyage
  if ([entry, shore].some(m => s >= m - 92 && s < m + 18))
    return { icon: 'edge', side: 0, label: 'この先、落下に注意' }
  const item = upcomingFeature(s)
  if (item) {
    const side = Math.sign(item.x) * (item.kind === 'ring' ? 1 : -1)
    return { icon: item.kind, side, label: stageHint(s) }
  }
  if (s > sea - 78 && s < sea - 18)
    return { icon: 'wave', side: 0, label: 'この先は波乗り。少し早めに曲がろう' }
  const fork = forkHint(s)
  if (fork) return { icon: 'fork', side: 0, label: fork }
  const turn = heading(s + 18) - heading(s + 86)
  if (Math.abs(turn) > .84)
    return { icon: 'curve', side: Math.sign(turn), label: turn < 0 ? '左カーブ' : '右カーブ' }
}
