/**
 * Programmatic entry template for @deepseek-ai/dsh-sdk-client@0.1.0-rc.5.
 * It intentionally exports a function instead of reading credentials or
 * running a model when imported.
 */
export function officialSdkOptions({ launch, provider, model, cwd, maxTokens }) {
  if (!launch || typeof launch.command !== 'string' || launch.command.length === 0) {
    throw new TypeError('launch.command must name the official JSON-RPC runtime executable')
  }
  if (launch.args !== undefined && !Array.isArray(launch.args)) {
    throw new TypeError('launch.args must be an array when provided')
  }
  return { launch, provider, model, cwd, maxTokens }
}

export async function runWithOfficialSdk({ prompt, ...options }) {
  if (typeof prompt !== 'string' && !Array.isArray(prompt)) {
    throw new TypeError('prompt must be text or an official ContentBlock array')
  }
  const { DeepSeekHarness } = await import('@deepseek-ai/dsh-sdk-client')
  const harness = new DeepSeekHarness(officialSdkOptions(options))
  try {
    return await harness.run(prompt)
  } finally {
    await harness.close()
  }
}
