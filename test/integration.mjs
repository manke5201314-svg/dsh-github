// 集成自测：用官方测试宿主模拟 dsh-go 的清单解析、视图校验和 invoke，
// 验证未连接状态的各个入口都给出人话提示、不抛异常。
// 用法：node test/integration.mjs

import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

// 隔离 DSH_HOME：本机真实 config.json 里有令牌，不隔离的话测到的都是「已连接」
const sandboxHome = await mkdtemp(join(tmpdir(), 'dsh-github-test-'))
process.env.DSH_HOME = sandboxHome

const KIT = '/root/.dsh/skills/dsh-go-plugin/kit'
const { createTestHost } = await import(pathToFileURL(join(KIT, 'lib/testing.js')).href)
const plugin = await import(pathToFileURL(new URL('../lib/index.js', import.meta.url).pathname).href)

const dir = new URL('..', import.meta.url).pathname
const dataDir = join(sandboxHome, 'dsh-go', 'plugin-data', 'dsh-go-github')

let passed = 0
async function test(name, fn) {
  try {
    await fn()
    passed += 1
    console.log(`ok   ${name}`)
  } catch (error) {
    console.error(`FAIL ${name}`)
    throw error
  }
}

function effectsOf(result) {
  return (result.effects ?? []).map((effect) => effect.type)
}

function firstToast(effects) {
  return (effects ?? []).find((effect) => effect.type === 'toast')?.text ?? ''
}

const host = createTestHost({ dir })
plugin.apply(host.ctx)
assert.equal(host.registrations().handlers.length, 2, '应注册 2 个处理函数（ghAdd / ghSetup）')

await test('未连接时面板是接入视图', async () => {
  const { view, stats } = await host.view('github')
  assert.equal(view.type, 'stack')
  assert.ok(stats.bytes < 32768)
  const json = JSON.stringify(view)
  assert.ok(json.includes('saveToken'), '应有令牌表单')
  assert.ok(!/ghp_[A-Za-z0-9]{5,}/.test(json), '视图里不能出现真实令牌')
})

await test('未连接时面板数据不含令牌', async () => {
  const feed = host.subscribe('github')
  await feed.settled
  assert.equal(feed.data.login, '—')
  assert.deepEqual(feed.data.repos, [])
  // form.token 是空字符串占位，只要没带出真实令牌就行
  assert.equal(feed.data.form.token, '', '表单里的令牌必须是空的')
  assert.ok(!/ghp_[A-Za-z0-9]{5,}/.test(JSON.stringify(feed.data)), '数据里不能有真实令牌')
})

// 0.1.2 起去掉了状态条与输入框胶囊，这两项只断言「确实没了」
await test('状态条与胶囊已下线', async () => {
  const reg = host.registrations()
  assert.equal((reg.strips ?? []).includes('status'), false, '不应再有 status 状态条')
  assert.equal(host.registrations().handlers.length, 2)
})

await test('加号工具：没写 owner/repo 时提示', async () => {
  const result = await host.invoke('ghAdd', { surface: 'composer.tools' })
  assert.match(firstToast(result.effects), /owner\/repo/)
})

await test('加号设置：剪贴板为空时提示', async () => {
  const result = await host.invoke('ghSetup', { surface: 'composer.tools' })
  assert.match(firstToast(result.effects), /剪贴板/)
})

await test('面板建仓：没有令牌时给出提示', async () => {
  const result = await host.invoke('github', { action: 'createRepo', value: { repoName: 'demo' } })
  const done = await result.settled
  assert.deepEqual(effectsOf(done), ['toast', 'patch'])
  assert.match(firstToast(done.effects), /先配置|令牌/)
})

await test('面板表单值：嵌套形状也能读到仓库名', async () => {
  const result = await host.invoke('github', {
    action: 'createRepo',
    value: { values: { 'data.form.repoName': 'nested-name' } },
  })
  const done = await result.settled
  assert.match(firstToast(done.effects), /先配置|令牌/)
})

await test('面板动作列表齐全', async () => {
  const reg = host.registrations()
  assert.equal(reg.dataPanels.includes('github'), true)
  const { view } = await host.view('github')
  const actions = new Set()
  const walk = (node) => {
    if (node === null || typeof node !== 'object') return
    if (Array.isArray(node)) return node.forEach(walk)
    if (typeof node.action === 'string') actions.add(node.action)
    else if (node.action?.id) actions.add(node.action.id)
    if (typeof node.submit?.id === 'string') actions.add(node.submit.id)
    for (const value of Object.values(node)) walk(value)
  }
  walk(view)
  assert.ok(actions.has('saveToken'))
})

await test('神计划：接入视图不渲染知识库区块', async () => {
  const { view } = await host.view('github')
  assert.ok(!JSON.stringify(view).includes('shenPush'), '未连接时不应出现知识库动作')
})

await test('神计划：已连接面板带知识库区块与三个动作', async () => {
  const { saveConfig } = await import('../lib/config.js')
  await saveConfig({ token: 'x', login: 'demo' })
  const { view } = await host.view('github')
  const json = JSON.stringify(view)
  assert.ok(json.includes('神计划知识库'), '面板应有神计划区块')
  for (const action of ['shenPush', 'shenPull', 'shenEnsure']) {
    assert.ok(json.includes(action), `面板应含动作 ${action}`)
  }
  assert.ok(!/ghp_[A-Za-z0-9]{5,}/.test(json), '视图里不能出现真实令牌')
})

await test('神计划：有令牌但网络不通时也给一句人话', async () => {
  const result = await host.invoke('github', { action: 'shenPush' })
  const done = await result.settled ?? result
  assert.ok((done.effects ?? []).length > 0, '至少要有提示')
})

await test('神计划：概览能读到本地知识库', async () => {
  const shen = await import('../lib/shen.js')
  const info = await shen.overview()
  assert.equal(typeof info.ok, 'boolean')
  assert.equal(typeof info.cases, 'number')
  assert.ok(info.files >= 0)
})

// 清理测试写入的配置（真实使用时这里存令牌，不能留着假数据）
await rm(sandboxHome, { recursive: true, force: true })
host.dispose()
console.log(`\n${passed} 项通过（已清理测试配置）`)
