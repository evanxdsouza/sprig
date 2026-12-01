/*
@title: Super Mari-O
@author: EVan XaVier
@description: A collector game about a bureaucrat who is chasing after coins, also tree mushroom sort of guy chases after him. 
@tags: ['collector', 'arcade']
@addedOn: 2026-12-01
*/

const player = "p"
const coin = "c"
const superCoin = "s"
const obstacle = "o"
const enemy = "e"

setLegend(
  [player, bitmap`
....LLLLL.......
....LLLLL.......
...LLLLLLL......
....00000.......
....05.50.......
....0.L.0.......
....00000.......
....22022.......
..0.00000.0.....
..0.03330.0.....
..000.3.000.....
....0...0.......
....00000.......
.....0.0........
....00.00.......
................`],
  [coin, bitmap`
................
......0000......
....00FFFF00....
...0FFFFFFFF0...
..0FFFFFFFFFF0..
..0FFFFFFFFFF0..
..0FFFFFFFFFF0..
...0FFFFFFFF0...
....00FFFF00....
......0000......
................
................
................
................
................
................`],
  [superCoin, bitmap`
................
....0000000.....
...0LLLLLLL0....
..0LL00000LL0...
..0L0LLLLL0L0...
..0L0L000L0L0...
..0L0LLLLL0L0...
..0LL00000LL0...
...0LLLLLLL0....
....0000000.....
................
................
................
................
................
................`],
  [obstacle, bitmap`
................
................
.....00000......
....0DDDDD0.....
....0D000D0.....
....0D0L0D0.....
....0D000D0.....
....0DDDDD0.....
.....00000......
................
................
................
................
................
................
................`],
  [enemy, bitmap`
................
......0000......
.....0DDDD0.....
....0DDDDDD0....
...0D0D00D0D0...
...0DDDDDDDD0...
....00000000....
.....0FFFF0.....
.....0FFFF0.....
....000..000....
................
................
................
................
................
................`]
)

setSolids([])

const MAP_WIDTH = 8
const MAP_HEIGHT = 8
const TOTAL_TILES = MAP_WIDTH * MAP_HEIGHT // 64
const FILL_THRESHOLD = 0.85 // grid considered "full" at 85%
const SUPER_MODE_DURATION = 10000 // 10 seconds in ms
const CIRCLE_RADIUS = 2 // radius of the orbiting ring

let score = 0
let superScore = 0
let coinCount = 0
let obstacleCount = 0
let moveCounter = 0
let inSuperMode = false
let superModeTimer = null
let superModeCoinsAtStart = 0
let superModeCoinsCollected = 0
let circleAngle = 0
let gameOver = false

setMap(map`
........
........
........
........
........
........
........
........`)

addSprite(1, 1, player)


function emptyTiles() {
  let empty = []
  for (let x = 0; x < MAP_WIDTH; x++) {
    for (let y = 0; y < MAP_HEIGHT; y++) {
      if (getAll().filter(s => s.x === x && s.y === y).length === 0) {
        empty.push({ x, y })
      }
    }
  }
  return empty
}

function randomEmpty() {
  const tiles = emptyTiles()
  if (tiles.length === 0) return null
  return tiles[Math.floor(Math.random() * tiles.length)]
}


function spawnCoin() {
  const t = randomEmpty()
  if (t) {
    addSprite(t.x, t.y, coin)
    coinCount++
  }
}

function spawnObstacle() {
  const t = randomEmpty()
  if (t) {
    addSprite(t.x, t.y, obstacle)
    obstacleCount++
  }
}

function spawnEnemy() {
  if (getAll(enemy).length >= 3) return
  const t = randomEmpty()
  if (t) addSprite(t.x, t.y, enemy)
}

function maybeSpawnSuper() {
  if (Math.random() < 0.25) {
    const t = randomEmpty()
    if (t) addSprite(t.x, t.y, superCoin)
  }
}


function moveEnemies() {
  const dirs = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 }
  ]

  getAll(enemy).forEach(e => {
    const d = dirs[Math.floor(Math.random() * dirs.length)]
    const nx = e.x + d.dx
    const ny = e.y + d.dy

    if (nx >= 0 && nx < MAP_WIDTH && ny >= 0 && ny < MAP_HEIGHT) {
      const blocked = getAll().some(s => s.x === nx && s.y === ny && (s.type === obstacle || s.type === enemy))
      if (!blocked) {
        e.x = nx
        e.y = ny
      }
    }
  })
}


function applySuperEffect() {
  const targetCoins = Math.floor(coinCount * 1.5)
  const targetObstacles = Math.min(obstacleCount * obstacleCount, 10)
  const coinsToAdd = targetCoins - coinCount
  const obstaclesToAdd = targetObstacles - obstacleCount
  for (let i = 0; i < coinsToAdd; i++) spawnCoin()
  for (let i = 0; i < obstaclesToAdd; i++) spawnObstacle()
}


function checkGridFull() {
  if (inSuperMode) return
  const occupied = TOTAL_TILES - emptyTiles().length
  if (occupied / TOTAL_TILES >= FILL_THRESHOLD) {
    triggerGridPurgeAndSuperMode()
  }
}

function triggerGridPurgeAndSuperMode() {
  const removeHalf = (arr) => {
    const half = Math.floor(arr.length / 2)
    for (let i = 0; i < half; i++) arr[i].remove()
  }

  removeHalf(getAll(coin))
  removeHalf(getAll(obstacle))
  removeHalf(getAll(superCoin))
  getAll(enemy).forEach(e => e.remove()) // Clear Goombas for Super Mode

  coinCount = getAll(coin).length
  obstacleCount = getAll(obstacle).length

  enterSuperMode()
}


function enterSuperMode() {
  inSuperMode = true
  superModeCoinsAtStart = getAll(coin).length
  superModeCoinsCollected = 0
  circleAngle = 0

  updateText()
  positionCircle()

  superModeTimer = setTimeout(() => {
    endSuperMode()
  }, SUPER_MODE_DURATION)
}

function positionCircle() {
  const p = getFirst(player)
  const allItems = [...getAll(coin), ...getAll(obstacle), ...getAll(superCoin)]
  const count = allItems.length
  if (count === 0) return

  circleAngle = Math.random() * 2 * Math.PI

  allItems.forEach((sprite, i) => {
    const angle = circleAngle + (2 * Math.PI * i) / count
    let nx = p.x + Math.round(CIRCLE_RADIUS * Math.cos(angle))
    let ny = p.y + Math.round(CIRCLE_RADIUS * Math.sin(angle))

    nx = Math.max(0, Math.min(MAP_WIDTH - 1, nx))
    ny = Math.max(0, Math.min(MAP_HEIGHT - 1, ny))

    sprite.x = nx
    sprite.y = ny
  })
}

function endSuperMode() {
  inSuperMode = false
  if (superModeTimer) {
    clearTimeout(superModeTimer)
    superModeTimer = null
  }

  const required = Math.ceil(superModeCoinsAtStart * 0.5)

  if (superModeCoinsCollected < required) {
    clearText()
    addText("GAME OVER", { x: 2, y: 3, color: color`2` })
    addText(`Got ${superModeCoinsCollected}/${required}`, { x: 2, y: 4, color: color`9` })
    addText("Press i to", { x: 2, y: 5, color: color`9` })
    addText("restart", { x: 3, y: 6, color: color`9` })
    gameOver = true
  } else {
    updateText()
  }
}


function updateText() {
  clearText()
  if (inSuperMode) {
    const required = Math.ceil(superModeCoinsAtStart * 0.5)
    addText("SUPER MODE!", { x: 1, y: 0, color: color`L` })
    addText(`${superModeCoinsCollected}/${required}`, { x: 1, y: 1, color: color`4` })
  } else {
    addText(`Score:${score}`, { x: 1, y: 0, color: color`3` })
    if (superScore > 0) {
      addText(`SUP:${superScore}`, { x: 1, y: 1, color: color`L` })
    }
  }
}


spawnCoin()
spawnCoin()
spawnObstacle()
spawnEnemy()
updateText()


function movePlayer(dx, dy) {
  if (gameOver) return
  const p = getFirst(player)
  const nx = p.x + dx
  const ny = p.y + dy
  if (nx >= 0 && nx < MAP_WIDTH && ny >= 0 && ny < MAP_HEIGHT) {
    p.x = nx
    p.y = ny
  }
}

onInput("w", () => movePlayer(0, -1))
onInput("s", () => movePlayer(0, 1))
onInput("a", () => movePlayer(-1, 0))
onInput("d", () => movePlayer(1, 0))

onInput("i", () => {
  if (gameOver) {
    gameOver = false
    score = 0
    superScore = 0
    coinCount = 0
    obstacleCount = 0
    moveCounter = 0
    inSuperMode = false
    if (superModeTimer) {
      clearTimeout(superModeTimer)
      superModeTimer = null
    }

    getAll(coin).forEach(s => s.remove())
    getAll(obstacle).forEach(s => s.remove())
    getAll(superCoin).forEach(s => s.remove())
    getAll(enemy).forEach(s => s.remove())
    getFirst(player).x = 1
    getFirst(player).y = 1

    spawnCoin()
    spawnCoin()
    spawnObstacle()
    spawnEnemy()
    updateText()
  }
})


afterInput(() => {
  if (gameOver) return
  const p = getFirst(player)
  moveCounter++

  if (!inSuperMode && moveCounter % 2 === 0) {
    moveEnemies()
  }

  getAll(coin).filter(c => c.x === p.x && c.y === p.y).forEach(c => {
    c.remove()
    coinCount--
    score += 1
    if (inSuperMode) {
      superModeCoinsCollected++
    } else {
      spawnCoin()
      maybeSpawnSuper()
      if (score % 3 === 0) spawnObstacle()
      if (score % 8 === 0) spawnEnemy()
    }
  })

  getAll(superCoin).filter(s => s.x === p.x && s.y === p.y).forEach(s => {
    s.remove()
    superScore += 1
    score += 3
    if (!inSuperMode) applySuperEffect()
  })

  getAll(obstacle).filter(ob => ob.x === p.x && ob.y === p.y).forEach(ob => {
    ob.remove()
    obstacleCount--
    score = Math.max(0, score - 2)
    if (!inSuperMode) spawnObstacle()
  })

  getAll(enemy).filter(en => en.x === p.x && en.y === p.y).forEach(en => {
    en.remove()
    score = Math.max(0, score - 3)
    if (!inSuperMode) spawnEnemy()
  })

  if (inSuperMode) positionCircle()

  checkGridFull()

  updateText()
})