import { clamp, type Random } from '../world/math'
import { type Person, remember, YEAR } from './age'
import { subject } from './arcana'
import { hasGift } from './ascension'
import { witness } from './beliefs'
import { note } from './continuity'
import type { Habitat } from './grid'
import { charter, service } from './circleWork'
import { artefact } from './heirlooms'
import type { State } from './model'
import { complete, dateAt, has, news, type Society } from './society'
import { gather, log, resource, site, spend, type Order } from './traditions'

function invite(c: Person, initiator: Person, reputation: number, secrecy: number) {
  const trust = c.life?.bonds.find((t) => t.id === initiator.id)?.trust ?? 0.4
  const net = trust * 0.27 + c.vision * 0.19 + (c.life?.sociability ?? 0.4) * 0.18 + reputation * 0.32
  return net - (c.life?.fear ?? 0) * 0.21 - secrecy * (1 - c.courage) * 0.12
}

export function circles(s: State, h: Habitat, g: Society, years: number, r: Random) {
  const local = s.age.realm.myth.orders.filter((v) => v.active && v.group === g.id)
  if (!local.length) convene(s, h, g, years, r)
  else {
    // Rotate priority when rival orders compete for energy or a civic project.
    if (local.length > 1 && Math.floor(s.tick / 300) % 2) local.reverse()
    for (const o of local) convene(s, h, g, years, r, o)
  }
}
function convene(s: State, h: Habitat, g: Society, years: number, r: Random, existing?: Order) {
  const realm = s.age.realm,
    m = realm.myth,
    p = s.age.polities[g.id],
    a = resource(s, g)
  const other = m.orders.find((x) => x.group === g.id && x.active && x !== existing)
  const scholars = m.studies.filter((t) => t.group === g.id && t.mastery >= 0.5)
  if (!existing && !scholars.length) return
  const vacant = (b: { x: number; z: number }) => !other || b.x !== other.x || b.z !== other.z
  const office =
    g.plots.find(
      (b) => vacant(b) && complete(b) && ['Temple', 'School', 'Library', 'Observatory'].includes(b.kind),
    ) ?? g.plots.find((b) => vacant(b) && complete(b) && ['Camp', 'Hall', 'Workshop'].includes(b.kind))
  if (!office) return
  const senior = scholars.find(
    (t) =>
      (!existing || existing.members.includes(t.person)) &&
      p.people.some((c) => c.id === t.person && hasGift(c, subject(t.discipline)[0])),
  )
  let o: Order
  if (!existing) {
    if (!senior || m.orders.length >= 64 || g.stock.fibre < 4 || !realm.abundance) return
    const founder = p.people.find((c) => c.id === senior.person)!
    const secrecy = clamp(
      (founder.gift?.hidden ? 0.55 : 0) +
        0.25 * (1 - g.openness) +
        0.34 * (founder.life?.fear ?? 0) +
        0.12 * (1 - founder.empathy),
    )
    const reputation = 0.35 + 0.35 * (founder.life?.reputation ?? 0) + 0.21 * g.cohesion
    const ally = p.people.find((c) => c !== founder && invite(c, founder, reputation, secrecy) > 0.45)
    if (!ally) return
    const symbol = ['Heron', 'Arc', 'Lantern', 'Leaf', 'Star', 'Crescent'][(founder.id + g.zone) % 6]
    const name = (secrecy > 0.55 ? 'Veiled ' : 'Circle of the ') + symbol
    const reason = founder.name + ' and ' + ally.name + ' pooled four fibre'
    o = {
      ...site(s, g, office),
      site: office.kind,
      name,
      color: g.color,
      founder: founder.id,
      leader: founder.id,
      members: [founder.id, ally.id],
      discipline: senior.discipline,
      purpose: senior.goal,
      symbol,
      secrecy,
      reputation,
      resources: 4,
      meetings: 0,
      active: true,
      last: s.tick,
      history: [reason],
    }
    g.stock.fibre -= 4
    m.orders.push(o)
    remember(ally, 'Joined ' + name)
    if (secrecy < 0.67) {
      news(s, g, 'culture', name + ' formed', reason, o.id)
      note(s, g, 'culture', name + ' formed', reason, o.purpose, s.serial)
    }
    if (years < 0.1) gather(s, h, g, o, 'Meeting', founder, ally)
    return
  }
  o = existing
  o.x = office.x
  o.z = office.z
  o.site = office.kind
  const stamp = (line: string) => dateAt(s.tick / 10) + ' · ' + line
  o.members = o.members.filter((id) => p.people.some((c) => c.id === id))
  if (!o.members.length) {
    o.leader = 0
    o.active = false
    log(o.history, stamp('No surviving members'))
    return
  }
  if (!o.members.includes(o.leader)) {
    o.leader = o.members[0]
    log(o.history, stamp('Leadership passed to ' + p.people.find((c) => c.id === o.leader)!.name))
  }
  if (s.tick - o.last < YEAR * 0.24) return
  o.last = s.tick
  const convenor = p.people.find((c) => c.id === o.leader)!
  const applicant = p.people.find(
    (c) =>
      !o.members.includes(c.id) &&
      !other?.members.includes(c.id) &&
      invite(c, convenor, o.reputation, o.secrecy) > 0.48,
  )
  if (applicant && o.members.length < 6) {
    o.members.push(applicant.id)
    log(o.history, stamp(applicant.name + ' admitted'))
    remember(applicant, 'Joined ' + o.name)
  }
  charter(s, g, o)
  // A dissenting specialist can leave with an ally, but needs another venue,
  // fresh material and a member who actually trusts them.
  if (!other && m.orders.length < 64 && o.members.length >= 3 && o.meetings > 0 && g.stock.fibre >= 4) {
    const dissent = p.people.find((c) => {
      const conflict = (c.life?.bonds.find((b) => b.id === convenor.id)?.trust ?? 0.5) < 0.29
      return (
        c !== convenor &&
        o.members.includes(c.id) &&
        (conflict || o.charter === 'Opposed') &&
        (c.life?.ambition ?? 0) > 0.58 &&
        scholars.some(
          (t) =>
            t.person === c.id && t.discipline !== o.discipline && hasGift(c, subject(t.discipline)[0]),
        )
      )
    })
    const ally =
      dissent &&
      p.people.find(
        (c) =>
          c !== dissent &&
          c !== convenor &&
          c.life?.bonds.some((b) => b.id === dissent.id && b.trust > 0.6),
      )
    const otherSite =
      ally &&
      g.plots.find(
        (b) =>
          b !== office &&
          complete(b) &&
          ['School', 'Temple', 'Hall', 'Library', 'Workshop'].includes(b.kind),
      )
    if (dissent && ally && otherSite) {
      const scholar = scholars.find((t) => t.person === dissent.id)!
      const name = dissent.name + '’s Circle'
      const reason =
        o.charter === 'Opposed' ? 'Opposed by the government' : 'Lost trust in ' + convenor.name
      const members = [dissent.id, ally.id]
      o.members = o.members.filter((id) => !members.includes(id))
      g.stock.fibre -= 4
      const split: Order = {
        ...site(s, g, otherSite),
        site: otherSite.kind,
        parent: o.id,
        name,
        color: g.color,
        founder: dissent.id,
        leader: dissent.id,
        members,
        discipline: scholar.discipline,
        purpose: scholar.goal,
        symbol: 'Branch',
        secrecy: o.charter === 'Opposed' ? 0.8 : 0.3,
        reputation: 0.4,
        resources: 4,
        meetings: 0,
        active: true,
        last: s.tick,
        history: [stamp(reason + ' · left ' + o.name + ' with ' + ally.name)],
      }
      m.orders.push(split)
      log(o.history, stamp(dissent.name + ' and ' + ally.name + ' resigned · ' + reason))
      remember(dissent, reason + ' · founded ' + name)
      remember(ally, 'Left ' + o.name + ' to join ' + name)
      if (split.secrecy <= 0.67) news(s, g, 'culture', name + ' broke away', reason, split.id)
      if (years < 0.1) gather(s, h, g, otherSite, 'Meeting', dissent, ally)
      return
    }
  }
  const leaving = p.people.find(
    (c) =>
      o.members.includes(c.id) && c !== convenor && invite(c, convenor, o.reputation, o.secrecy) < 0.28,
  )
  if (leaving) {
    o.members = o.members.filter((id) => id !== leaving.id)
    log(o.history, stamp(leaving.name + ' resigned after losing trust'))
    remember(leaving, 'Left ' + o.name)
  }
  const people = p.people.filter((c) => o.members.includes(c.id))
  if (people.length < 2) {
    if (o.meetings && !scholars.length) {
      o.active = false
      log(o.history, stamp('Closed after losing its practitioners'))
    }
    return
  }
  if (o.resources < 1 && g.stock.fibre >= 2 && o.charter === 'Sponsored' && p.treasury >= 1) {
    const provider = people.find((c) => c.job === 'Merchant') ?? convenor
    p.treasury--
    provider.wealth++
    o.resources += 2
    g.stock.fibre -= 2
    log(o.history, stamp('Council paid ' + provider.name + ' one coin to supply two fibre'))
  } else if (o.resources < 1 && g.stock.fibre >= 5 && o.reputation > 0.3 && o.charter !== 'Opposed') {
    o.resources += 2
    g.stock.fibre -= 2
  }
  if (o.resources < 1 || a.stored < 1.5) return
  const task = service(s, g, o, people)
  const apprentice = people.find((c) => c.id !== convenor.id)!
  if (task) {
    const { result, actor, partner } = task
    spend(a, partner ? 2.5 : 1.5)
    o.resources -= partner ? 1.5 : 1
    o.reputation = clamp(o.reputation + 0.065)
    log(o.history, stamp(result))
    if (o.secrecy > 0.67 && o.reputation > 0.82) {
      o.secrecy = 0.45
      news(s, g, 'culture', o.name + ' opened its doors', result, o.id)
    }
    if (o.secrecy <= 0.67) witness(s, g, actor, o, result)
    if (years < 0.1)
      gather(s, h, g, o, 'Ritual', actor, partner ?? (actor === convenor ? apprentice : convenor))
  } else {
    const joint = m.studies.find(
      (t) => t.group === g.id && o.members.includes(t.person) && t.mastery < 1 && t.practice < 0.8,
    )
    if (joint) {
      joint.practice = clamp(joint.practice + 0.2)
      spend(a, 0.5)
      o.resources -= 0.5
      log(o.history, stamp(joint.discipline + ' study session'))
      if (years < 0.1) gather(s, h, g, o, 'Teaching', convenor, apprentice)
    } else if (
      senior &&
      senior.mastery === 1 &&
      a.stored >= 3 &&
      g.stock.stone >= 6 &&
      g.stock.wood >= 5 &&
      !m.relics.some((v) => v.group === g.id) &&
      r.next() < 0.6
    ) {
      const kind =
        senior.discipline === 'Healing'
          ? 'Healing crystal'
          : senior.discipline === 'Spatial'
            ? 'Portal key'
            : senior.discipline === 'Enchantment'
              ? 'Blueprint'
              : has(g, 'Library')
                ? 'Enchanted book'
                : 'Ring'
      const creator = people.find((c) => c.id === senior.person)
      if (!creator || !artefact(s, g, creator, kind)) return
      g.stock.stone -= 6
      g.stock.wood -= 5
      o.resources--
      spend(a, 3)
      log(o.history, stamp(kind + ' created · 6 stone, 5 wood'))
      if (years < 0.1)
        gather(s, h, g, o, 'Discovery', convenor, creator === convenor ? apprentice : creator)
    } else return
  }
  o.meetings++
}
