const HOOK_NAMES = new Set(['useState'])

function isCallTo(node, names) {
  if (node.type !== 'CallExpression') return false
  const callee = node.callee
  if (callee.type === 'Identifier') return names.has(callee.name)
  return callee.type === 'MemberExpression' && callee.property.type === 'Identifier' && names.has(callee.property.name)
}

function walk(node, visitorKeys, visit) {
  if (!node || typeof node.type !== 'string') return
  visit(node)
  for (const key of visitorKeys[node.type] ?? []) {
    const child = node[key]
    if (Array.isArray(child)) child.forEach((item) => walk(item, visitorKeys, visit))
    else walk(child, visitorKeys, visit)
  }
}

function findVariable(scope, name) {
  for (let current = scope; current; current = current.upper) {
    const found = current.set.get(name)
    if (found) return found
  }
  return null
}

function readsPageData(init) {
  if (!init) return false
  let found = false
  const stack = [init]
  while (stack.length > 0) {
    const node = stack.pop()
    if (!node) continue
    if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === 'usePage') found = true
    if (node.type === 'MemberExpression') stack.push(node.object)
    if (node.type === 'CallExpression') stack.push(node.callee)
  }
  return found
}

const noComments = {
  meta: { type: 'problem', schema: [], messages: { comment: 'Comments are banned. Rename things so the code says it, or fix the cause.' } },
  create(context) {
    const { sourceCode } = context
    const report = () => {
      for (const comment of sourceCode.comments ?? sourceCode.getAllComments()) context.report({ loc: comment.loc, messageId: 'comment' })
    }
    return { Program: report, StyleSheet: report }
  },
}

const stateDiscipline = {
  meta: {
    type: 'problem',
    schema: [{ type: 'object', properties: { allowParamState: { type: 'boolean' } }, additionalProperties: false }],
    messages: {
      copiesProps:
        'useState must not copy props or page props. Read them directly, derive during render, use an uncontrolled input with defaultValue, or reset with `key`.',
      chain: 'Three or more useState calls in one component: model it as a reducer or a typed state machine with a discriminated union.',
    },
  },
  create(context) {
    const allowParamState = context.options[0]?.allowParamState === true
    const frames = []
    const enter = (node) => frames.push({ node, count: 0 })
    const exit = () => frames.pop()
    return {
      FunctionDeclaration: enter,
      'FunctionDeclaration:exit': exit,
      FunctionExpression: enter,
      'FunctionExpression:exit': exit,
      ArrowFunctionExpression: enter,
      'ArrowFunctionExpression:exit': exit,
      CallExpression(node) {
        if (!isCallTo(node, HOOK_NAMES)) return
        const frame = frames[frames.length - 1]
        if (!frame) return
        frame.count += 1
        if (frame.count === 3) context.report({ node, messageId: 'chain' })
        const argument = node.arguments[0]
        if (!argument || allowParamState) return
        const sourceCode = context.sourceCode
        let copies = false
        walk(argument, sourceCode.visitorKeys, (inner) => {
          if (inner.type === 'CallExpression' && inner.callee.type === 'Identifier' && inner.callee.name === 'usePage') copies = true
          if (inner.type !== 'Identifier') return
          const scope = sourceCode.getScope(inner)
          const variable = findVariable(scope, inner.name)
          if (!variable) return
          for (const definition of variable.defs) {
            const insideArgument = definition.name.range[0] >= argument.range[0] && definition.name.range[1] <= argument.range[1]
            if (insideArgument) continue
            if (definition.type === 'Parameter') copies = true
            if (definition.type === 'Variable' && readsPageData(definition.node.init)) copies = true
          }
        })
        if (copies) context.report({ node, messageId: 'copiesProps' })
      },
    }
  },
}

export default { rules: { 'no-comments': noComments, 'state-discipline': stateDiscipline } }
