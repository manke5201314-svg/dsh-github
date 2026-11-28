// 插件自测：不联网也能跑的部分（表单解析、目标解析、本地路径、神计划文件筛选）。
// 用法：node test/run.mjs

import assert from 'node:assert/strict'
import { join } from 'node:path'

import { boolOf, readForm, stringOf } from '../lib/forms.js'
import { checkRepoName, parseTarget, localPath } from '../lib/ops.js'
import * as shen from '../lib/shen.js'
let passed = 0

function test(name, fn) {
  try {
    fn()
    passed += 1
    console.log(`ok   ${name}`)
  } catch (error) {
    console.error(`FAIL ${name}`)
    throw error
  }
}

async function testAsync(name, fn) {
  try {
    await fn()
    passed += 1
    console.log(`ok   ${name}`)
  } catch (error) {
    console.error(`FAIL ${name}`)
    throw error
  }
}

// ── 目标解析 ───────────────────────────────────────────────
test('parseTarget: owner/repo', () => {
  assert.deepEqual(parseTarget('octocat/Hello-World').full, 'octocat/Hello-World')
})
test('parseTarget: 带 .git 的链接', () => {
  assert.equal(parseTarget('https://github.com/octocat/Hello-World.git').full, 'octocat/Hello-World')
})
test('parseTarget: git@ 形式', () => {
  assert.equal(parseTarget('git@github.com:octocat/Hello-World.git').full, 'octocat/Hello-World')
})
test('parseTarget: 省略协议的 github.com', () => {
  assert.equal(parseTarget('github.com/octocat/Hello-World').full, 'octocat/Hello-World')
})
test('parseTarget: 无效输入返回 null', () => {
  assert.equal(parseTarget(''), null)
  assert.equal(parseTarget('just-a-name'), null)
  assert.equal(parseTarget('a/b/c'), null)
  assert.equal(parseTarget('https://gitlab.com/a/b'), null)
})

// ── 仓库名校验 ─────────────────────────────────────────────
test('checkRepoName: 合法名', () => {
  assert.equal(checkRepoName(' my-project_1.0 '), 'my-project_1.0')
})
test('checkRepoName: 非法名抛错', () => {
  assert.throws(() => checkRepoName('我的仓库'), /字母、数字/)
  assert.throws(() => checkRepoName('   '), /仓库名/)
  assert.throws(() => checkRepoName('..'), /换个/)
})

// ── 表单值宽容解析 ─────────────────────────────────────────
test('readForm: 直接平铺字段', () => {
  const out = readForm({ value: { repoName: 'demo', private: false } }, ['repoName', 'private'])
  assert.equal(out.repoName, 'demo')
  assert.equal(out.private, false)
})
test('readForm: 嵌套 bind 路径', () => {
  const out = readForm({ value: { 'data.form.addTarget': 'a/b' } }, ['addTarget'])
  assert.equal(out.addTarget, 'a/b')
})
test('readForm: 深一层的 values 对象', () => {
  const out = readForm({ value: { values: { form: { token: 'ghp_x' } } } }, ['token'])
  assert.equal(out.token, 'ghp_x')
})
test('readForm: 单字段表单直接给字符串', () => {
  const out = readForm({ value: 'ghp_abc' }, ['token'])
  assert.equal(out.token, 'ghp_abc')
})
test('readForm: 读不到时为空', () => {
  assert.deepEqual(readForm(undefined, ['token']), {})
})

// ── 布尔/字符串工具 ────────────────────────────────────────
test('boolOf/stringOf', () => {
  assert.equal(boolOf(undefined, true), true)
  assert.equal(boolOf('false', true), false)
  assert.equal(boolOf(false, true), false)
  assert.equal(stringOf('  x  '), 'x')
  assert.equal(stringOf(undefined), '')
})

// ── 本地路径 ───────────────────────────────────────────────
test('localPath 拼接', () => {
  assert.equal(localPath({ baseDir: '/tmp/base' }, 'a/b'), join('/tmp/base', 'a', 'b'))
})

// ── 神计划：同步筛选（不联网） ─────────────────────────────
await testAsync('shen: collect 只收文本，跳过缓存与备份', async () => {
  const files = await shen.collect()
  assert.ok(files.size > 0, '应能收集到知识库文件')
  for (const rel of files.keys()) {
    assert.ok(!rel.includes('__pycache__'), `不应收缓存 ${rel}`)
    assert.ok(!rel.includes('.bak'), `不应收备份 ${rel}`)
    assert.ok(!rel.endsWith('.pyc'), `不应收 pyc ${rel}`)
    assert.ok(!rel.startsWith('sync/'), `不应收 sync/（含令牌来源）${rel}`)
  }
})

await testAsync('shen: overview 数字与文件不矛盾', async () => {
  const info = await shen.overview()
  if (!info.ok) return
  assert.ok(info.rules >= 0 && info.verified <= info.rules, 'verified 不应超过总规则数')
  assert.ok(info.files >= 1)
})

console.log(`\n${passed} 项通过`)
