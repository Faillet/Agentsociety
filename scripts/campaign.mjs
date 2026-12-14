import assert from 'node:assert/strict'
import * as S from '../docs/vale/sim.js'
for (const hard of [false, true]) {
  let s = S.fresh(hard)
  const wait = (fn, n = 900) => {
    for (let i = 0; i < n && !fn(); i++) S.tick(s)
    assert.ok(fn(), JSON.stringify({ ch: s.ch, t: s.t, stock: s.stock, pop: s.pop, need: String(fn) }))
  }
  function construct(id) {
    const i = S.plots.findIndex((_, j) => S.valid(s, id, j))
    assert.ok(i >= 0)
    wait(() => S.can(s, S.defs[id].cost))
    assert.ok(S.build(s, id, i))
    assert.equal(S.build(s, id, i), false)
    wait(() => !s.b[i].left)
  }
  const quest = () => {
    wait(() => S.done(s))
    assert.ok(S.claim(s, hard ? 1 : 0))
    assert.equal(S.claim(s, 0), false)
    s = JSON.parse(JSON.stringify(s))
    console.log('Chapitre', s.ch, s.t, 's', s.pop, 'habitants')
  }
  const voyage = () => {
    const i = s.trip
    wait(() => S.can(s, S.trips[i][4]))
    assert.ok(S.travel(s, i))
    assert.equal(S.travel(s, i), false)
    wait(() => s.trip > i)
  }
  function improve(i) {
    wait(() => S.can(s, S.upgradeCost(s.b[i])))
    assert.ok(S.upgrade(s, i))
    wait(() => !s.b[i].left)
  }
  function research(i) {
    wait(() => S.can(s, S.tech[i][2]))
    assert.ok(S.invent(s, i))
  }
  function contract() {
    wait(() => S.can(s, S.deal(s)[0]))
    assert.ok(S.trade(s))
  }
  assert.ok(!S.claim(s, 0) && !S.travel(s, 0) && !S.build(s, 'forge', 6) && !S.build(s, 'house', 13))
  construct('wood')
  construct('stone')
  quest()
  construct('saw')
  voyage()
  quest()
  construct('house')
  construct('market')
  quest()
  construct('mine')
  contract()
  voyage()
  quest()
  construct('forge')
  improve(1)
  improve(4)
  improve(5)
  quest()
  construct('house')
  construct('farm')
  construct('inn')
  voyage()
  quest()
  construct('observatory')
  research(0)
  research(1)
  quest()
  construct('house')
  construct('house')
  voyage()
  contract()
  contract()
  contract()
  quest()
  for (let i of [2, 3, 6, 7, 8, 9, 10]) improve(i)
  research(2)
  research(4)
  quest()
  construct('beacon')
  quest()
  if (S.capacity(s) < 35) construct('house')
  contract()
  contract()
  contract()
  voyage()
  quest()
  for (let i of [1, 2, 3, 4, 5, 6, 7, 8]) improve(i)
  quest()
  assert.equal(s.ch, 12)
  assert.ok(!Object.values(s.stock).some((n) => n < 0 || !Number.isFinite(n)))
  assert.ok(!S.remove(s, 0))
}
const city = S.fresh()
city.ch = 12
assert.ok(S.vote(city, 1))
assert.ok(!S.vote(city, 0))
assert.ok(!S.fund(city, 0))
for (const key in city.stock) city.stock[key] = 50000
for (const i in S.wonders) {
  for (let j = 0; j < 3; j++) assert.ok(S.fund(city, i))
  assert.ok(!S.fund(city, i))
}
for (let t = 0; t < 120; t++) S.tick(city)
assert.ok(S.vote(city, 1) && city.leader === -1)
console.log('Deux campagnes, conseil et grands ouvrages validés.')
