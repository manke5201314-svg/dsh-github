// 神计划（Project Shen）子模块：把本地 .agent-presets/self-evolving 知识库
// 当成本插件里的一个普通仓库来处理——建仓、推送、拉取都复用 ops/remote，
// 不依赖 Python、不依赖本机 git、不依赖 ghapi.py 的令牌来源。
//
// 与原独立插件 local-shen 的区别：那边只给命令和状态条；这里直接能推能拉。

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

import * as api from './api.js'
import * as ops from './ops.js'
import { UserError } from './ops.js'
import * as remote from './remote.js'

// 仓库名固定，owner 一律取令牌账号：写死别人账号会让推送永远 404。
export const SHEN = {
  name: 'shen-plan',
  private: true,
}

/** shen-plan 仓库地址；登录名未知时返回 relativeless 的空串，由调用方补。 */
export function repoUrl(login) {
  return login === '' ? '' : `https://github.com/${login}/${SHEN.name}`
}

/** 同步到仓库根下的这些条目；其余（含 sync/ 里的 token、exports 大包）一律不碰。 */
const SYNC_ITEMS = ['memory.md', 'PLAN-shen.md', 'USAGE.md', 'preset.yml', 'ledger', 'traces', 'gaps', 'eval', 'migrate', 'sources']

const SKIP_DIRS = new Set(['__pycache__', 'repo', '.git', 'node_modules'])
const SKIP_EXT = ['.pyc', '.log']
const SKIP_NAMES = new Set(['results.tsv', 'bootlog.tsv'])

/** 知识库根目录：DSH_HOME 优先，其次家目录。 */
export function shenRoot() {
  const home = process.env.DSH_HOME && process.env.DSH_HOME !== '' ? process.env.DSH_HOME : join(process.env.HOME || '/root', '.dsh')
  return resolve(home, '.agent-presets', 'self-evolving')
}

export function exists(root = shenRoot()) {
  return existsSync(join(root, 'ledger'))
}

async function readdirSafe(dir) {
  try {
    return await readdir(dir, { withFileTypes: true })
  } catch {
    return []
  }
}

/** 该走仓库的文件：相对路径 → 绝对路径。跳过缓存、日志和备份。 */
export async function collect(root = shenRoot()) {
  const out = new Map()
  const walk = async (abs, prefix) => {
    for (const entry of await readdirSafe(abs)) {
      const child = join(abs, entry.name)
      const rel = prefix === '' ? entry.name : `${prefix}/${entry.name}`
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name)) continue
        await walk(child, rel)
        continue
      }
      if (!entry.isFile()) continue
      const lower = entry.name.toLowerCase()
      if (lower.includes('.bak') || SKIP_NAMES.has(entry.name)) continue
      if (SKIP_EXT.some((ext) => lower.endsWith(ext))) continue
      out.set(rel, child)
    }
  }
  for (const item of SYNC_ITEMS) {
    const abs = join(root, item)
    if (!existsSync(abs)) continue
    if (item.includes('.')) {
      out.set(item, abs)
      continue
    }
    await walk(abs, item)
  }
  return out
}

/** 概览数字，全部读本地文件，不联网。 */
export async function overview(root = shenRoot()) {
  const summary = { ok: exists(root), root, rules: 0, verified: 0, facts: 0, gaps: 0, cases: 0, files: 0 }
  if (!summary.ok) return summary
  const text = async (rel) => {
    try {
      return await readFile(join(root, rel), 'utf8')
    } catch {
      return ''
    }
  }
  const rules = await text('ledger/rules.md')
  summary.rules = (rules.match(/^\s*-\s*R\d+\s*\[/gm) ?? []).length
  summary.verified = (rules.match(/〔verified〕/g) ?? []).length
  const facts = await text('ledger/facts.tsv')
  summary.facts = Math.max(0, facts.split('\n').filter((line) => line.trim() !== '').length - 1)
  summary.gaps = ((await text('gaps/gaps.md')).match(/^\s*-\s*G\d+\s*\[/gm) ?? []).length
  try {
    const cases = JSON.parse(await text('eval/cases.json'))
    summary.cases = Array.isArray(cases?.cases) ? cases.cases.length : 0
  } catch {
    summary.cases = 0
  }
  summary.files = (await collect(root)).size
  return summary
}

/** 知识库在手机上的本地副本：baseDir/owner/repo，读屏与手动检查都方便。 */
export function localDir(config, login = '') {
  const owner = login !== '' ? login : config.login
  return join(config.baseDir, owner, SHEN.name)
}

async function remoteName(config) {
  const login = config.login !== '' ? config.login : String((await api.getUser(config)).login ?? '')
  if (login === '') throw new UserError('GitHub 没返回账号信息')
  return `${login}/${SHEN.name}`
}

/** 仓库是否已经在 GitHub 上（只读）。 */
export async function hasRemote(config) {
  if (config.token === '') return false
  try {
    const fullName = `${config.login}/${SHEN.name}`
    const repo = await api.getRepo(config, fullName)
    return Boolean(repo?.full_name)
  } catch {
    return false
  }
}

/** 建私有仓库（已存在则复用）。 */
export async function ensureRepo(config) {
  if (config.token === '') throw new UserError('先在面板配置 GitHub 令牌')
  if (!exists()) throw new UserError('本机没有神计划知识库')
  if (await hasRemote(config)) return { fullName: `${config.login}/${SHEN.name}`, created: false }
  const created = await ops.createRepo(config, { name: SHEN.name, privateRepo: true, description: '神计划知识库：规则 / 用例 / 轨迹 / 缺口' })
  return { fullName: created.fullName, created: true, path: created.path }
}

/** 知识库 → 本地副本 → GitHub。先镜像待同步文件，再复用现有推送逻辑。 */
export async function push(config, { message = 'sync: 神计划同步' } = {}) {
  if (config.token === '') throw new UserError('先在面板配置 GitHub 令牌')
  const root = shenRoot()
  if (!exists(root)) throw new UserError('本机没有神计划知识库')
  const files = await collect(root)
  if (files.size === 0) throw new UserError('知识库是空的，没什么可推')
  const fullName = await remoteName(config)
  const dir = localDir(config)
  if (!remote.isRepo(dir)) await remote.pullRepo(config, fullName, dir)
  for (const [rel, abs] of files) {
    const target = join(dir, rel)
    mkdirSync(join(target, '..'), { recursive: true })
    writeFileSync(target, await readFile(abs))
  }
  const pushed = await ops.pushCurrent({ ...config, current: fullName }, message)
  return { fullName, dir, files: files.size, changed: pushed.files, committed: pushed.committed }
}

/** GitHub → 本地副本 → 知识库。只覆盖纳入同步的条目，其余本机文件不动。 */
export async function pull(config) {
  if (config.token === '') throw new UserError('先在面板配置 GitHub 令牌')
  const fullName = await remoteName(config)
  const dir = localDir(config)
  const pulled = await remote.pullRepo(config, fullName, dir)
  const root = shenRoot()
  let restored = 0
  const copyTree = (abs, rel) => {
    for (const entry of readdirSync(abs, { withFileTypes: true })) {
      const a = join(abs, entry.name)
      const r = `${rel}/${entry.name}`
      if (entry.isDirectory()) {
        copyTree(a, r)
        continue
      }
      mkdirSync(join(root, rel), { recursive: true })
      writeFileSync(join(root, r), readFileSync(a))
      restored += 1
    }
  }
  for (const item of SYNC_ITEMS) {
    const from = join(dir, item)
    if (!existsSync(from)) continue
    if (statSync(from).isFile()) {
      writeFileSync(join(root, item), readFileSync(from))
      restored += 1
      continue
    }
    copyTree(from, item)
  }
  return { fullName, dir, files: pulled.files, restored }
}

/** 知识库相对 shen-plan 仓库的未推送文件数（拿不到远端时返回 null）。
 *  比对对象必须是「知识库目录 vs shen-plan 仓库」；早先误拿 dsh-github 仓库比，数字恒偏大。 */
export async function pendingCount(config) {
  if (config.token === '') return null
  try {
    const fullName = await remoteName(config)
    const head = await remote.remoteHead(config, fullName)
    const local = await collect()
    let count = 0
    for (const [rel, abs] of local) {
      const info = head.files.get(rel)
      if (info === undefined || info.sha !== remote.blobSha(readFileSync(abs))) count += 1
    }
    for (const rel of head.files.keys()) if (!local.has(rel)) count += 1
    return count
  } catch {
    return null
  }
}

/** 恢复到新设备的命令（面板里给文字，不自动执行）。 */
export const MIGRATE_CMDS = [
  ['新机接入（只报告）', 'cd ~/.dsh/.agent-presets/self-evolving && python3 migrate/onboard.py --check'],
  ['新机接入（写回账本）', 'cd ~/.dsh/.agent-presets/self-evolving && python3 migrate/onboard.py --apply'],
  ['全套体检', 'sh ~/.dsh/.agent-presets/self-evolving/ledger/grow.sh --strict'],
]